/** Dope Sheet gerak: orang, kuda, dan kereta. Baris ringkasan, take rekaman, lalu satu baris per bagian badan. */
import { useState } from 'react';
import { controlsOf, framesOfControl, framesOfTrack, isPinFrame, layerCh, layersOf, TRAIN_ID, type ActorAnimTrack, type AnimRigKind } from '../../anim/animRig';
import { takeEnd } from '../../anim/takes';
import type { CurveSpec } from '../../rigmoFormat';
import type { RigmoSession } from '../../rigmoSession';
import { curveOfAnim, withCurve } from '../../timeline/channels';
import { IconHorse, IconHuman, IconTrain } from '../BlenderIcons';
import { nameOf } from '../EasePicker';
import { KeyDot, place, Row, RowBtn, shapeOf, Span, Twist, useTools, type KeyShape } from './parts';

type Sel = RigmoSession['animSelKeys'][number];
const tok = (s: Sel) => `${s.actorId}|${s.control}|${s.frame}`;
const ICON = { train: IconTrain, horse: IconHorse, human: IconHuman };
const TINT = { train: 'text-[#F1CB88]', horse: 'text-[#7FC48F]', human: 'text-[#E8A15A]' };

export function MotionRows() {
  const tools = useTools(), { session, stage } = tools, { timeline, project: proj } = session, { duration } = proj;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const tracks = proj.actorAnim?.tracks ?? {}, sel = session.animSel, picked = new Set(session.animSelKeys.map(tok));
  const cast: Array<{ id: string; name: string; rig: AnimRigKind }> = [
    ...proj.aiStage.actors.map((a) => ({ id: a.id, name: a.name, rig: 'human' as const })),
    ...(proj.aiStage.horses ?? []).map((h) => ({ id: h.id, name: h.name, rig: 'horse' as const })),
    ...(session.trainAvailable ? [{ id: TRAIN_ID, name: 'Kereta No. 27', rig: 'train' as const }] : []),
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

  const dots = (actorId: string, control: string | null, frames: number[], shape: (f: number) => KeyShape) => {
    const tr = tracks[actorId];
    return frames.map((f) => {
      const s: Sel = { actorId, control, frame: f };
      const pin = control !== '__pose' && isPinFrame(tr, control, f, control && tr ? layerCh(tr, session.activeLayer(tr)) : undefined);
      return (
        <KeyDot
          key={f}
          f={f}
          on={picked.has(tok(s))}
          shape={pin ? 'ring' : shape(f)}
          size={control ? 10 : 11}
          token={JSON.stringify(s)}
          title={pin ? `Penahan di frame ${f}: batas pengaruh edit. Seret untuk melebarkan` : `Frame ${f}. Klik ke sana, seret untuk menggeser, Shift+klik menambah pilihan`}
          onPointerDown={(e) => dragKey(e, s)}
          onContextMenu={(e) => {
            if (!picked.has(tok(s))) session.setAnimSelKeys([s]);
            tools.menu(e, `Frame ${f}`, [
              { label: 'Salin', meta: 'Ctrl+C', run: () => timeline.copy() },
              control !== null && control !== '__pose' && { label: 'Atur di Graph Editor', run: () => { session.selectAnimActor(actorId); session.selectAnimControl(control); timeline.open('motion', 'graph'); } },
              { label: 'Hapus key', meta: 'Del', danger: true, run: () => session.deleteAnimKeys() },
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
            tools.menu(e, t.name, [{ label: 'Ubah menjadi key', meta: 'B', run: () => session.bakeTake(actorId, t.id) }, { label: 'Buang take', meta: 'Del', danger: true, run: () => session.removeSelectedTake() }]);
          }}
          title={`${rec ? 'Rekaman' : 'Take'} ${t.name}, frame ${t.f0} sampai ${end}. Seret: geser. Tepi: potong. B: ubah jadi key`}
          style={place(session, t.f0, end)}
          className={`absolute inset-y-[3px] z-[5] flex min-w-[6px] cursor-grab items-center overflow-hidden rounded-[3px] border px-1.5 text-[10px] ${
            rec ? (on ? 'border-[#FF9A8C] bg-[#8E3027] text-white' : 'border-[#9E3B33] bg-[#5A2422]/90 text-[#F6D2CD]') : on ? 'border-[#FFC46B] bg-[#8A5A1E] text-white' : 'border-[#7A5A2E] bg-[#5A4122]/90 text-[#F3DDB5]'
          }`}
        >
          {!!t.blendIn && <span className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-white/35 to-transparent" style={{ width: `${Math.min(100, (t.blendIn / len) * 100)}%` }} />}
          {!!t.blendOut && <span className="pointer-events-none absolute inset-y-0 right-0 bg-gradient-to-l from-white/35 to-transparent" style={{ width: `${Math.min(100, (t.blendOut / len) * 100)}%` }} />}
          <span onPointerDown={(e) => dragTake(e, actorId, t.id, 'in', t.f0)} className="absolute inset-y-0 left-0 z-[1] w-[6px] cursor-ew-resize hover:bg-white/30" />
          <span className="relative truncate pl-1">{t.link ? 'Bersama kuda: ' : ''}{t.name}</span>
          <span onPointerDown={(e) => dragTake(e, actorId, t.id, 'out', end)} className="absolute inset-y-0 right-0 z-[1] w-[6px] cursor-ew-resize hover:bg-white/30" />
        </div>
        {t.hold && next > end + 1 && <div title={`Pose terakhir ditahan sampai frame ${next}`} style={place(session, end, next)} className="absolute top-1/2 z-[4] border-t-2 border-dashed border-[#9E3B33]/80" />}
      </span>
    );
  });

  if (!cast.length) return <Row label="Belum ada pemeran" tone="bg-[#1B1B1B]" />;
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
              h={24}
              on={mine}
              tone={mine ? 'bg-[#232A36]' : 'bg-[#1E1E1E]'}
              title="Klik untuk memilih, klik ganda untuk memfokuskan viewport"
              onLabel={() => session.selectAnimActor(c.id)}
              onLabelDouble={() => stage.focusAnimActor(c.id)}
              label={
                <>
                  <Twist open={isOpen} onClick={() => setOpen((o) => ({ ...o, [c.id]: !isOpen }))} />
                  <Icon width={12} height={12} className={`shrink-0 ${mine ? 'text-white' : TINT[c.rig]}`} />
                  <span className="truncate">{c.name}{layer && <span className="ml-1 text-[10px] opacity-70">{layer}</span>}</span>
                </>
              }
              right={<span className="tabular-nums text-[10px] opacity-60">{frames.length || ''}</span>}
            >
              {frames.length > 1 && <div style={place(session, frames[0], frames[frames.length - 1])} className="pointer-events-none absolute inset-y-[7px] rounded-[2px] bg-[#C27A2C]/25" />}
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
              {dots(c.id, null, frames, () => 'diamond')}
              {!frames.length && !tr?.takes?.length && mine && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[10px] text-[#7A8597]">Ubah pose di viewport, atau rekam dengan F9</span>}
            </Row>
            {isOpen && !!tr?.poseKeys?.length && (
              <Row depth={1} h={20} label={<span className="text-[#E0B67A]">Pose dari rekaman</span>} right={<span className="text-[10px] tabular-nums text-[#8A7A60]">{tr.poseKeys.length}</span>} title="Pose lengkap hasil rekaman. Key bagian badan ditambahkan di atasnya">
                {dots(c.id, '__pose', tr.poseKeys.map((k) => k.f), () => 'diamond')}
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
                  tone="bg-[#1A1A1A]"
                  on={mine && session.animControl === d.id}
                  label={<span className="truncate">{d.label}</span>}
                  onLabel={() => { session.selectAnimActor(c.id); session.selectAnimControl(d.id); }}
                >
                  {(tr?.contacts ?? []).filter((x) => x.control === d.id).map((x) => (
                    <div
                      key={x.id}
                      title={`Menempel ke ${x.space === 'world' ? 'tempat' : 'kuda'}, frame ${x.f0} sampai ${x.f1}`}
                      style={place(session, x.f0, x.f1)}
                      onPointerDown={(e) => { e.stopPropagation(); session.selectAnimActor(c.id); session.selectAnimControl(d.id); session.selectAnimContact({ actorId: c.id, contactId: x.id }); }}
                      className={`absolute inset-y-[4px] z-[4] cursor-pointer rounded-[2px] border ${session.animSelContact?.contactId === x.id ? 'border-[#BFD9FF] bg-[#4A78C2]' : x.space === 'world' ? 'border-[#2E4C7A] bg-[#2E4C7A]/80' : 'border-[#2F6045] bg-[#2F6045]/80'}`}
                    />
                  ))}
                  {fs.slice(0, -1).map((f, i) => (
                    <Span
                      key={f}
                      f0={f}
                      f1={fs[i + 1]}
                      label={curveAt(f) ? nameOf(curveAt(f)!) : 'Halus'}
                      held={curveAt(f)?.preset === 'hold'}
                      onClick={(e) => tools.ease(e, { title: `${d.label}, sesudah frame ${f}`, smooth: true, current: () => curveAt(f), pick: (_p, curve) => setCurve(tr!, d.id, f, curve) })}
                    />
                  ))}
                  {dots(c.id, d.id, fs, (f) => shapeOf(curveAt(f)))}
                </Row>
              );
            })}
          </div>
        );
      })}
      {session.trainAvailable && !tracks[TRAIN_ID] && sel?.actorId !== TRAIN_ID && (
        <Row h={24} tone="bg-[#1B1B1B]" label={<span className="text-[#8A8A8A]">Kereta mengikuti jadwalnya</span>} right={<RowBtn title="Atur sendiri posisi kereta No. 27" onClick={() => session.selectAnimActor(TRAIN_ID)}>Atur kereta</RowBtn>} />
      )}
    </>
  );
}
