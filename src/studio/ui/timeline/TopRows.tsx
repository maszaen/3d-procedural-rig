/** Baris yang sama di semua editor: ruler, shot, slow-mo, grafis 2D, kejadian cerita, dan dialog. */
import { useMemo, useState } from 'react';
import { listMotionScenes } from '../../filmOverlay';
import { cutEndFrame } from '../../rigmoFormat';
import { FPS, lineFrames, ragdollFrames } from '../../scene';
import { rulerStep } from '../../timeline/view';
import { IconMarkerCut } from '../BlenderIcons';
import { Bar, LABEL_W, place, Row, RowBtn, useTools, type MenuList, lanesOf } from './parts';

export function timecode(frame: number) {
  const f = Math.max(0, Math.round(frame)), two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(f / (60 * FPS)))}:${two(Math.floor(f / FPS) % 60)}:${two(f % FPS)}`;
}

export function Ruler({ label, sheetRef }: { label: string; sheetRef: React.RefObject<HTMLDivElement | null> }) {
  const tools = useTools(), { session, width, frameAt } = tools, { view } = session.timeline;
  const { duration, workArea: [a, b] } = session.project;
  const step = rulerStep(view.span / Math.max(1, width), FPS), ticks: number[] = [];
  for (let f = Math.max(0, Math.ceil(view.f0 / step) * step); f <= Math.min(duration, view.f1); f += step) ticks.push(f);
  const edge = (which: 0 | 1) => (e: React.PointerEvent) => {
    e.stopPropagation();
    tools.drag(e, { anchor: which ? b : a, skip: [which ? b : a], undo: false, cursor: 'ew-resize', move: (df) => (which ? session.setWorkArea(a, b + df) : session.setWorkArea(a + df, b)) });
  };
  return (
    <div className="flex h-[25px] shrink-0 border-b border-[#161616] bg-[#242424]">
      <div style={{ width: LABEL_W }} className="flex shrink-0 items-center justify-between gap-2 border-r border-[#161616] bg-[#282828] px-2.5 text-[10.5px] text-[#A6A6A6]">
        <span className="min-w-0 truncate">{label}</span>
        <span className="shrink-0 tabular-nums text-[#808080]" title="Area kerja: rentang yang diputar berulang">{a} sampai {b}</span>
      </div>
      <div
        ref={sheetRef}
        title="Seret untuk menggeser playhead. Shift = menempel ke key dan shot. Klik ganda = tampilkan semua"
        onDoubleClick={() => view.fit()}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          session.seek(frameAt(e.clientX, e.shiftKey));
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && session.seek(frameAt(e.clientX, e.shiftKey))}
        className="relative min-w-0 flex-1 cursor-ew-resize overflow-hidden bg-[#202020]"
      >
        <div style={place(session, a, b)} className="absolute inset-y-0 border-t-2 border-[#4772B3]/80 bg-white/[0.05]">
          <span title="Awal area kerja" onPointerDown={edge(0)} className="absolute inset-y-0 left-0 w-[7px] cursor-ew-resize bg-[#4772B3]/60 hover:bg-[#4772B3]" />
          <span title="Akhir area kerja" onPointerDown={edge(1)} className="absolute inset-y-0 right-0 w-[7px] cursor-ew-resize bg-[#4772B3]/60 hover:bg-[#4772B3]" />
        </div>
        {session.simCachedUpTo > 0 && (
          <div title="Bagian hijau sudah dihitung, jadi diputar dan digeser tanpa menunggu" style={place(session, 0, Math.min(session.simCachedUpTo, duration))} className="absolute bottom-0 h-[3px] bg-[#5FAF5F]/80" />
        )}
        {ticks.map((f) => (
          <div key={f} style={place(session, f)} className="pointer-events-none absolute inset-y-0 whitespace-nowrap border-l border-[#343434] pl-1 pt-[5px] text-[10px] tabular-nums leading-none text-[#9E9E9E]">
            {f}
            {step >= FPS && f > 0 && <span className="ml-1 text-[#666]">{f % FPS ? (f / FPS).toFixed(1) : f / FPS}s</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

const hue = (i: number) => `hsl(${(i * 47) % 360} 45% 52%)`;

export function ShotRow() {
  const tools = useTools(), { session, stage, width, frameAt } = tools, { view } = session.timeline, { duration } = session.project;
  const menu = (cut: (typeof session.cuts)[number]): MenuList => [
    { label: 'Buat key awal dan akhir shot', run: () => { session.seek(cut.frame); session.ensureShotStartEndKeys(); } },
    { label: 'Belah shot di playhead', run: () => session.splitShotAtPlayhead(true) },
    { label: 'Perbesar ke shot ini', run: () => view.show(cut.frame, cutEndFrame(session.cuts, session.cuts.indexOf(cut), duration)) },
    '-',
    { label: `Mulai shot di playhead (${session.frame})`, run: () => { session.pushUndoSnapshot(); session.moveCut(cut.id, session.frame); } },
    { label: `Akhiri shot di playhead (${session.frame})`, run: () => session.setCutEnd(cut.id, session.frame, true) },
    { label: 'Sampai shot berikutnya', run: () => session.setCutEnd(cut.id, null, true) },
    '-',
    { label: 'Hapus shot', danger: true, run: () => session.deleteCut(cut.id) },
  ];
  const real = session.cameras.find((c) => c.id === session.selectedCamera.id);
  return (
    <Row
      h={36}
      label={<><IconMarkerCut width={12} height={12} className="shrink-0 text-[#57B87B]" /><span>Shot</span></>}
      right={
        <>
          <span className="tabular-nums text-[10px] text-[#8C8C8C]">{session.cuts.length}</span>
          <RowBtn title="Kamera baru tepat di pandangan viewport sekarang, dengan shot 3 detik mulai di playhead" onClick={() => { stage.addShotFromView(3); tools.openTab('rig'); }}>
            + Shot
          </RowBtn>
        </>
      }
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
            style={place(session, cut.frame, end)}
            title={`${i + 1}. ${title}\nKamera: ${cam?.name ?? '-'}\nFrame ${cut.frame} sampai ${end} (${(len / FPS).toFixed(1)} dtk)\nKlik: pilih. Klik ganda: buka shot. Seret tepinya: awal dan akhir. Klik kanan: menu`}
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
            className={`absolute inset-y-[2px] flex cursor-pointer flex-col justify-center overflow-hidden rounded-[2px] border pl-[7px] pr-1 leading-tight ${
              chosen ? 'border-[#FFAF29] bg-[#3E3A32] text-white' : now ? 'border-[#4772B3]/70 bg-[#2F3746] text-white' : 'border-[#363636] bg-[#2B2B2B] text-[#CCCCCC] hover:bg-[#343434]'
            }`}
          >
            <span className="pointer-events-none absolute inset-y-0 left-0 w-[3px]" style={{ background: hue(i) }} />
            {px < 30 ? (
              <span className="text-center text-[9.5px] font-semibold text-[#EEE]">{i + 1}</span>
            ) : (
              <>
                <span className="flex min-w-0 items-center gap-1 text-[10.5px]">
                  <span className="shrink-0 rounded-[2px] bg-black/35 px-[3px] text-[9.5px] font-semibold">{i + 1}</span>
                  {px >= 60 && <span className="truncate">{title}</span>}
                </span>
                {px >= 60 && <span className="truncate text-[9px] tabular-nums text-[#9A9A9A]">{(len / FPS).toFixed(1)} dtk{cam && cut.label && cam.name !== cut.label ? ` · ${cam.name}` : ''}</span>}
              </>
            )}
            <span onPointerDown={grab('start')} className="absolute inset-y-0 left-0 z-10 w-[8px] cursor-ew-resize hover:bg-white/25" />
            <span onPointerDown={grab('end')} className="absolute inset-y-0 right-0 z-10 w-[8px] cursor-ew-resize bg-white/10 hover:bg-white/40" />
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
      h={24}
      title="Bagian yang diperlambat atau dipercepat, lengkap dengan peralihan masuk dan keluarnya"
      label="Kecepatan"
      right={<RowBtn title="Slow-mo 2 detik di playhead, seperempat kecepatan" onClick={add}>+ Slow-mo</RowBtn>}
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
            on={session.selectedItem?.kind === 'warp' && session.selectedItem.warpId === w.id}
            title={`Kecepatan ${w.rate}×, frame ${now.f0} sampai ${now.f1}. Seret untuk menggeser, klik ganda untuk mengatur`}
            className="border-[#7A5A2E] text-white"
            onClick={() => session.selectTimelineItem({ kind: 'warp', warpId: w.id })}
            onDouble={() => openTab('curve')}
            onDrag={(edge) => {
              let next = { id: w.id, f0: w.f0, f1: w.f1 };
              return {
                move: (df) => {
                  next = { id: w.id, f0: edge === 'end' ? w.f0 : Math.min(w.f0 + df, edge === 'start' ? w.f1 - 1 : Infinity), f1: edge === 'start' ? w.f1 : Math.max(w.f1 + df, edge === 'end' ? w.f0 + 1 : -Infinity) };
                  setDraft(next);
                },
                end: () => {
                  setDraft(null);
                  if (next.f0 !== w.f0 || next.f1 !== w.f1) session.updateTimeWarp(w.id, { f0: next.f0, f1: next.f1 }, session.retimeCamerasOnWarp);
                },
              };
            }}
          >
            <span className="h-full" style={{ width: `${(w.rampIn / len) * 100}%`, background: 'linear-gradient(90deg, rgba(230,168,53,.05), rgba(230,168,53,.45))' }} />
            <span className="flex h-full flex-1 items-center justify-center bg-[#E6A835]/45 font-medium">{w.rate < 1 ? `${+(1 / w.rate).toFixed(1)}× lebih lambat` : `${w.rate.toFixed(2)}×`}</span>
            <span className="h-full" style={{ width: `${(w.rampOut / len) * 100}%`, background: 'linear-gradient(90deg, rgba(230,168,53,.45), rgba(230,168,53,.05))' }} />
          </Bar>
        );
      })}
    </Row>
  );
}

export function GraphicsRow() {
  const tools = useTools(), { session, frameAt } = tools, scenes = listMotionScenes();
  const pick = (end: boolean): MenuList => scenes.map((s) => ({ label: s.label, meta: `${s.sec} dtk`, run: () => session.addMotionClip(s.id, end) }));
  return lanesOf(session.motionClips).map((lane, i) => (
    <Row
      key={i}
      title="Judul, penunjuk, panel data, dan caption. Klik klipnya untuk mengisi"
      label={i ? '' : 'Grafis'}
      right={
        !i && (
          <>
            <RowBtn title="Taruh grafis di playhead" onClick={(e) => tools.menu(e, 'Grafis di playhead', pick(false))}>+ Grafis</RowBtn>
            <RowBtn title="Layar penuh di ujung timeline" onClick={(e) => tools.menu(e, 'Layar penuh di akhir', pick(true))}>+ Akhir</RowBtn>
          </>
        )
      }
      onDoubleClick={(e) => { session.seek(frameAt(e.clientX, true)); tools.menu(e, 'Grafis di playhead', pick(false)); }}
    >
      {lane.map((c) => {
        const full = c.mode === 'full2d', name = String(c.data?.judul ?? c.data?.isi ?? '') || c.label;
        return (
          <Bar
            key={c.id}
            f0={c.f0}
            f1={c.f1}
            on={session.selectedItem?.kind === 'motion2d' && session.selectedItem.clipId === c.id}
            title={`${c.label}: ${name}, ${((c.f1 - c.f0) / FPS).toFixed(1)} dtk. ${full ? 'Menggantikan gambar 3D' : 'Di atas gambar 3D'}`}
            className={full ? 'border-[#7E63B8] bg-[#4A3A72] text-white' : 'border-[#2F7F92] bg-[#23525E] text-white'}
            onClick={() => session.selectTimelineItem({ kind: 'motion2d', clipId: c.id })}
            onDouble={() => session.seek(c.f0)}
            onMenu={(e) => tools.menu(e, name, [
              { label: full ? 'Tampilkan di atas gambar 3D' : 'Gantikan gambar 3D', run: () => session.updateMotionClip(c.id, { mode: full ? 'overlay3d' : 'full2d' }, true) },
              { label: 'Duplikat di playhead', run: () => session.addMotionClip(c.sceneId, false, (c.f1 - c.f0) / FPS, { ...c.data }) },
              '-',
              ...(full ? [{ label: 'Hapus dan rapatkan', danger: true, run: () => session.deleteMotionClip(c.id, true) }] : []),
              { label: 'Hapus', danger: true, run: () => session.deleteMotionClip(c.id, false) },
            ])}
            onDrag={(edge) => ({
              move: (df) => {
                if (edge === 'start') session.updateMotionClip(c.id, { f0: Math.min(c.f1 - 6, Math.max(0, c.f0 + df)) });
                else if (edge === 'end') session.updateMotionClip(c.id, { f1: Math.max(c.f0 + 6, c.f1 + df) });
                else session.updateMotionClip(c.id, { f0: Math.max(0, c.f0 + df), f1: Math.max(0, c.f0 + df) + c.f1 - c.f0 });
              },
            })}
          >
            <span className="truncate px-2">{name}</span>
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
      if (k.kind === 'ragdoll') out.push({ f: k.frame, label: `${name(k.actor)} jatuh`, color: '#F06464', icon: '✖' });
      else if (k.kind === 'jump') out.push({ f: k.frame, label: `${name(k.actor)} lompat`, color: '#8FD06A', icon: '⤒' });
      else if (k.kind === 'horseAction') out.push({ f: k.frame, label: `${name(k.horse)}: ${k.action}`, color: '#E6A835', icon: '♞' });
      else if (k.kind === 'mount') out.push({ f: k.frame, label: `${name(k.actor)} naik ${name(k.horse)}`, color: '#6FB7F0', icon: '↑' });
      else if (k.kind === 'dismount') out.push({ f: k.frame, label: `${name(k.actor)} turun`, color: '#6FB7F0', icon: '↓' });
      else if (k.kind === 'sound') out.push({ f: k.frame, label: `Suara ${k.sound}`, color: '#B48CF0', icon: '♪' });
    }
    for (const fx of st.fx ?? []) out.push(fx.kind === 'bullet'
      ? { f: fx.f0, label: `${name(fx.from)} menembak ${name(fx.to)}`, color: '#FF8A3D', icon: '✸' }
      : { f: fx.f0, label: `Pintu ${fx.name}`, color: '#C9A36B', icon: '▭' });
    return out.sort((a, b) => a.f - b.f);
  }, [st]);
  if (!events.length) return null;
  return (
    <Row title="Kejadian dari jalan cerita. Klik untuk ke sana" label="Kejadian" right={<span className="tabular-nums text-[10px] text-[#8C8C8C]">{events.length}</span>} tone="bg-[#1C1C1C]">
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
            className="absolute inset-y-[2px] flex cursor-pointer items-center gap-[3px] overflow-hidden whitespace-nowrap border-l-2 pl-[2px] pr-1 text-[9.5px] text-[#DADADA] hover:bg-white/10"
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
    <Row h={24} label="Dialog" title="Kalimat yang diucapkan pemeran. Klik untuk ke sana" tone="bg-[#1B1B1B]">
      {lines.map((k) => {
        const len = k.kind === 'line' ? lineFrames(k.text, k.voice?.duration ?? k.dur) : ragdollFrames(k);
        if (!session.timeline.view.sees(k.frame, k.frame + len)) return null;
        const who = st.actors.find((a) => a.id === k.actor)?.name ?? '', text = k.kind === 'line' ? `${who}: ${k.text}` : `${who} terjatuh`;
        return (
          <button
            key={k.id}
            type="button"
            title={text}
            style={place(session, k.frame, k.frame + len)}
            onClick={() => { session.seek(k.frame); stage.focusWorkCameraOnActor(k.actor); }}
            className="absolute inset-y-[3px] flex min-w-[10px] cursor-pointer items-center overflow-hidden rounded-[2px] border border-[#383838] bg-[#292929] px-1.5 text-[10px] text-[#BDBDBD] hover:bg-[#343434] hover:text-white"
          >
            <span className="truncate">{text}</span>
          </button>
        );
      })}
    </Row>
  );
}
