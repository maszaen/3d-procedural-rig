/** Dope Sheet gerak: orang, kuda, dan kereta. Baris ringkasan, take rekaman, lalu satu baris per bagian badan. */
import { useState } from 'react';
import { controlsOf, framesOfControl, framesOfTrack, isPinFrame, layerCh, layersOf, TRAIN_ID, type ActorAnimTrack, type AnimRigKind } from '../../anim/animRig';
import { takeEnd } from '../../anim/takes';
import type { CurveSpec } from '../../rigmoFormat';
import type { RigmoSession } from '../../rigmoSession';
import { curveOfAnim, withCurve } from '../../timeline/channels';
import { IconHorse, IconHuman, IconTrain } from '../BlenderIcons';
import { nameOf } from '../EasePicker';
import { CLIP, CLIP_ON, Fade, KeyDot, place, Row, RowBtn, Span, TRACK, Trim, Twist, useTools } from './parts';

type Sel = RigmoSession['animSelKeys'][number];
const tok = (s: Sel) => `${s.actorId}|${s.control}|${s.frame}`;
const ICON = { train: IconTrain, horse: IconHorse, human: IconHuman };

export function MotionRows() {
  const tools = useTools(), { session, stage } = tools, { timeline, project: proj } = session, { duration } = proj;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const tracks = proj.actorAnim?.tracks ?? {}, sel = session.animSel, picked = new Set(session.animSelKeys.map(tok));
  const cast: Array<{ id: string; name: string; rig: AnimRigKind }> = [
    ...proj.aiStage.actors.map((a) => ({ id: a.id, name: a.name, rig: 'human' as const })),
    ...(proj.aiStage.horses ?? []).map((h) => ({ id: h.id, name: h.name, rig: 'horse' as const })),
    ...(session.trainAvailable ? [{ id: TRAIN_ID, name: 'Train No. 27', rig: 'train' as const }] : []),
  ];

  const dragKey = (e: React.PointerEvent, s: Sel) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    if (e.shiftKey) return session.setAnimSelKeys([s], true);
    const many = session.animSelKeys.length > 1 && picked.has(tok(s)), group = many ? [...session.animSelKeys] : [s];
    if (!many) session.setAnimSelKeys([s]);
    const orig = { tracks: structuredClone(tracks), sel: group };
    tools.drag(e, {
      anchor: s.frame, skip: group.map((g) => g.frame),
      move: (df) => session.moveAnimKeys(orig, df),
      click: () => {
        if (s.actorId !== sel?.actorId) session.selectAnimActor(s.actorId);
        if (s.control && s.control !== '__pose') session.selectAnimControl(s.control);
        session.seek(s.frame);
      },
    });
  };
  const dragTake = (e: React.PointerEvent, actorId: string, takeId: string, mode: 'move' | 'in' | 'out', at: number) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    session.selectTake({ actorId, takeId });
    const orig = structuredClone(tracks);
    tools.drag(e, {
      anchor: at, skip: [at], cursor: mode === 'move' ? 'grabbing' : 'ew-resize',
      move: (df) => (mode === 'move' ? session.moveTake(orig, actorId, takeId, df) : session.trimTake(orig, actorId, takeId, mode, df)),
      click: () => actorId !== sel?.actorId && session.selectAnimActor(actorId),
    });
  };

  const dots = (actorId: string, control: string | null, frames: number[]) => {
    const tr = tracks[actorId];
    return frames.map((f) => {
      const s: Sel = { actorId, control, frame: f };
      const pin = control !== '__pose' && isPinFrame(tr, control, f, control && tr ? layerCh(tr, session.activeLayer(tr)) : undefined);
      return (
        <KeyDot
          key={f}
          f={f}
          on={picked.has(tok(s))}
          pin={pin}
          token={JSON.stringify(s)}
          title={pin ? `Anchor at frame ${f}: the edge of the edit. Drag to widen it` : `Frame ${f}. Click to go there, drag to move, Shift+click to add to the selection`}
          onPointerDown={(e) => dragKey(e, s)}
          onContextMenu={(e) => {
            if (!picked.has(tok(s))) session.setAnimSelKeys([s]);
            tools.menu(e, `Frame ${f}`, [
              { label: 'Copy', meta: 'Ctrl+C', run: () => timeline.copy() },
              control !== null && control !== '__pose' && { label: 'Edit in Graph Editor', run: () => { session.selectAnimActor(actorId); session.selectAnimControl(control); timeline.open('motion', 'graph'); } },
              { label: 'Delete Key', meta: 'Del', danger: true, run: () => session.deleteAnimKeys() },
            ]);
          }}
        />
      );
    });
  };

  const setCurve = (tr: ActorAnimTrack, control: string, frame: number, curve: CurveSpec) => {
    session.pushUndoSnapshot();
    const ch = layerCh(tr, session.activeLayer(tr));
    for (const id of Object.keys(ch)) if (id.startsWith(`${control}.`)) ch[id] = ch[id].map((k) => (k.f === frame ? withCurve(k, curve) : k));
    session.commit();
  };

  const takes = (actorId: string, tr: ActorAnimTrack | undefined) => (tr?.takes ?? []).map((t) => {
    const end = takeEnd(t), len = Math.max(1, end - t.f0), rec = t.source === 'scene', on = session.animSelTake?.takeId === t.id;
    const next = (tr?.takes ?? []).filter((x) => x !== t && x.f0 > end).reduce((m, x) => Math.min(m, x.f0), duration);
    return (
      <span key={t.id}>
        <div
          data-take={t.id}
          onPointerDown={(e) => dragTake(e, actorId, t.id, 'move', t.f0)}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            session.selectTake({ actorId, takeId: t.id });
            tools.menu(e, t.name, [{ label: 'Bake to Keyframes', meta: 'B', run: () => session.bakeTake(actorId, t.id) }, { label: 'Remove Take', meta: 'Del', danger: true, run: () => session.removeSelectedTake() }]);
          }}
          title={`${rec ? 'Recording' : 'Take'} ${t.name}, frame ${t.f0} to ${end}. Drag: move. Edges: trim. B: bake to keyframes`}
          style={{ ...place(session, t.f0, end), background: rec ? TRACK.take : TRACK.speed }}
          className={`${CLIP} z-[5] min-w-[6px] cursor-grab ${on ? CLIP_ON : 'hover:brightness-110'}`}
        >
          <Fade a={(t.blendIn ?? 0) / len} b={(t.blendOut ?? 0) / len} />
          <span className="relative truncate px-[9px]">{t.link ? 'With horse: ' : ''}{t.name}</span>
          <Trim side="left" onPointerDown={(e) => dragTake(e, actorId, t.id, 'in', t.f0)} />
          <Trim side="right" onPointerDown={(e) => dragTake(e, actorId, t.id, 'out', end)} />
        </div>
        {t.hold && next > end + 1 && <div title={`Last pose held until frame ${next}`} style={place(session, end, next)} className="absolute top-1/2 z-[4] border-t border-dashed border-[#9A6A64]" />}
      </span>
    );
  });

  if (!cast.length) return <Row depth={1} label="No cast yet" />;
  return (
    <>
      {cast.map((c) => {
        const tr = tracks[c.id], mine = sel?.actorId === c.id, isOpen = open[c.id] ?? mine, lch = tr ? layerCh(tr, session.activeLayer(tr)) : undefined;
        const frames = framesOfTrack(tr), Icon = ICON[c.rig], issues = c.rig === 'human' ? stage.animEditor.issuesOf(c.id) : null;
        const layer = tr && tr.layers?.length ? layersOf(tr).find((l) => l.id === session.activeLayer(tr))?.name : null;
        const rows = controlsOf(c.rig).filter((d) => framesOfControl(tr, d.id, lch).length || tr?.contacts?.some((x) => x.control === d.id) || (mine && session.animControl === d.id));
        return (
          <div key={c.id}>
            <Row
              h={26}
              tint={TRACK.key}
              on={mine}
              note={frames.length || ''}
              tone="bg-[#222222]"
              title="Click to select, double-click to focus the viewport"
              onLabel={() => session.selectAnimActor(c.id)}
              onLabelDouble={() => stage.focusAnimActor(c.id)}
              label={
                <>
                  <Twist open={isOpen} onClick={() => setOpen((o) => ({ ...o, [c.id]: !isOpen }))} />
                  <Icon width={12} height={12} className={`shrink-0 ${mine ? 'text-white' : 'text-[#9A9A9A]'}`} />
                  <span className="truncate">{c.name}{layer && <span className="ml-1 text-[10px] opacity-70">{layer}</span>}</span>
                </>
              }
            >
              {frames.length > 1 && <div style={place(session, frames[0], frames[frames.length - 1])} className="pointer-events-none absolute inset-y-[9px] rounded-full bg-white/[0.09]" />}
              {takes(c.id, tr)}
              {issues && [...issues].map(([f, list]) => (
                <button
                  key={`i${f}`}
                  type="button"
                  title={`Frame ${f}: ${list.map((x) => x.msg).join('. ')}`}
                  style={place(session, f)}
                  onPointerDown={(e) => { e.stopPropagation(); session.selectAnimActor(c.id); session.seek(f); session.selectAnimControl(list[0].control); }}
                  className={`absolute bottom-0 z-[6] -ml-[1px] h-[5px] w-[3px] cursor-pointer ${list.some((x) => x.sev === 'CRITICAL') ? 'bg-[#FF3B3B]' : 'bg-[#FFA94D]'}`}
                />
              ))}
              {dots(c.id, null, frames)}
              {!frames.length && !tr?.takes?.length && mine && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[10px] text-[#7A8597]">Pose it in the viewport, or record with F9</span>}
            </Row>
            {isOpen && !!tr?.poseKeys?.length && (
              <Row depth={1} h={20} label="Recorded pose" note={tr.poseKeys.length} title="Full pose from the recording. Body part keys are added on top">
                {dots(c.id, '__pose', tr.poseKeys.map((k) => k.f))}
              </Row>
            )}
            {isOpen && rows.map((d) => {
              const fs = framesOfControl(tr, d.id, lch), first = Object.keys(lch ?? {}).find((id) => id.startsWith(`${d.id}.`));
              const curveAt = (f: number) => { const k = first ? lch![first].find((x) => x.f === f) : undefined; return k ? curveOfAnim(k) : null; };
              return (
                <Row
                  key={d.id}
                  depth={1}
                  h={20}
                  on={mine && session.animControl === d.id}
                  label={<span className="truncate">{d.label}</span>}
                  onLabel={() => { session.selectAnimActor(c.id); session.selectAnimControl(d.id); }}
                >
                  {(tr?.contacts ?? []).filter((x) => x.control === d.id).map((x) => (
                    <div
                      key={x.id}
                      title={`Attached to ${x.space === 'world' ? 'the world' : 'the horse'}, frame ${x.f0} to ${x.f1}`}
                      style={place(session, x.f0, x.f1)}
                      onPointerDown={(e) => { e.stopPropagation(); session.selectAnimActor(c.id); session.selectAnimControl(d.id); session.selectAnimContact({ actorId: c.id, contactId: x.id }); }}
                      className={`absolute inset-y-[4px] z-[4] cursor-pointer rounded-[3px] ${x.space === 'world' ? 'bg-[#3F5573]' : 'bg-[#3C5F4C]'} ${session.animSelContact?.contactId === x.id ? 'shadow-[inset_0_0_0_1.5px_#FFAF29]' : 'hover:brightness-125'}`}
                    />
                  ))}
                  {fs.slice(0, -1).map((f, i) => (
                    <Span
                      key={f}
                      f0={f}
                      f1={fs[i + 1]}
                      label={curveAt(f) ? nameOf(curveAt(f)!) : 'Smooth'}
                      held={curveAt(f)?.preset === 'hold'}
                      onClick={(e) => tools.ease(e, { title: `${d.label}, after frame ${f}`, smooth: true, current: () => curveAt(f), pick: (_p, curve) => setCurve(tr!, d.id, f, curve) })}
                    />
                  ))}
                  {dots(c.id, d.id, fs)}
                </Row>
              );
            })}
          </div>
        );
      })}
      {session.trainAvailable && !tracks[TRAIN_ID] && sel?.actorId !== TRAIN_ID && (
        <Row h={24} depth={1} label={<span className="text-[#8A8A8A]">Train follows its schedule</span>} right={<RowBtn title="Animate the position of train No. 27 yourself" onClick={() => session.selectAnimActor(TRAIN_ID)}>Animate train</RowBtn>} />
      )}
    </>
  );
}
