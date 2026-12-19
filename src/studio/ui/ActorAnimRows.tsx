/**
 * ActorAnimRows.tsx — Baris keyframe animasi aktor di Dope Sheet (di bawah track kamera).
 *
 *  • Baris ringkasan per aktor/kuda (semua key aktor di satu frame) + baris per kontrol sendi bila dibuka.
 *  • Klik diamond = pindah playhead + pilih key. Shift+klik = multi-pilih. Seret = geser key (grup ikut).
 *  • Delete menghapus key terpilih (lihat App.tsx), I = key kontrol terpilih.
 */
import { useState } from 'react';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { controlsOf, framesOfControl, framesOfTrack, isPinFrame, layerCh, layersOf, TRAIN_ID, type ActorAnimTrack, type AnimRigKind } from '../anim/animRig';
import { takeEnd } from '../anim/takes';
import { IconHorse, IconHuman, IconTrain } from './BlenderIcons';

type Sel = RigmoSession['animSelKeys'][number];
const tok = (s: Sel) => `${s.actorId}|${s.control}|${s.frame}`;

export function ActorAnimRows({
  session,
  stage,
  duration,
  pct,
}: {
  session: RigmoSession;
  stage: RigmoStage;
  duration: number;
  pct: (f: number) => string;
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const proj = session.project;
  const tracks = proj.actorAnim?.tracks ?? {};
  const cast: Array<{ id: string; name: string; rig: AnimRigKind }> = [
    ...proj.aiStage.actors.map((a) => ({ id: a.id, name: a.name, rig: 'human' as const })),
    ...(proj.aiStage.horses ?? []).map((h) => ({ id: h.id, name: h.name, rig: 'horse' as const })),
    ...(session.trainAvailable ? [{ id: TRAIN_ID, name: 'Kereta No. 27', rig: 'train' as const }] : []),
  ];
  const sel = session.animSel;
  const hasAnim = (t: ActorAnimTrack | undefined) =>
    !!t && (layersOf(t).some((l) => Object.keys(l.ch).length > 0) || !!t.takes?.length || !!t.poseKeys?.length || !!t.contacts?.length);
  const shown = cast.filter((c) => hasAnim(tracks[c.id]) || c.id === sel?.actorId);
  const selTok = new Set(session.animSelKeys.map(tok));

  const startDrag = (e: React.PointerEvent, s: Sel) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    if (e.shiftKey) {
      session.setAnimSelKeys([s], true);
      return;
    }
    const already = session.animSelKeys.length > 1 && selTok.has(tok(s));
    const group = already ? [...session.animSelKeys] : [s];
    if (!already) session.setAnimSelKeys([s]);
    const trackEl = (e.currentTarget as HTMLElement).parentElement!;
    const rect = trackEl.getBoundingClientRect();
    const x0 = e.clientX;
    const orig = { tracks: structuredClone(session.project.actorAnim?.tracks ?? {}), sel: group };
    let moved = false;
    let lastDf = 0;
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - x0;
      if (!moved && Math.abs(dx) < 3) return;
      if (!moved) {
        moved = true;
        session.pushUndoSnapshot();
        document.body.style.cursor = 'grabbing';
      }
      const df = Math.round((dx / Math.max(1, rect.width)) * duration);
      if (df === lastDf) return;
      lastDf = df;
      session.moveAnimKeys(orig, df);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
      if (!moved) {
        if (s.actorId !== session.animSel?.actorId) session.selectAnimActor(s.actorId);
        if (s.control && s.control !== '__pose') session.selectAnimControl(s.control);
        session.seek(s.frame);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const diamonds = (actorId: string, control: string | null, frames: number[], summary: boolean) =>
    frames.map((f) => {
      const s: Sel = { actorId, control, frame: f };
      const on = selTok.has(tok(s));
      const tr0 = tracks[actorId];
      const pin = control !== '__pose' && isPinFrame(tr0, control, f, control && tr0 ? layerCh(tr0, session.activeLayer(tr0)) : undefined);
      if (pin && !on) {
        return (
          <button
            key={f}
            type="button"
            onPointerDown={(e) => startDrag(e, s)}
            title={`f${f} · key penahan (batas edit lokal) · seret untuk melebarkan/menyempitkan`}
            style={{ left: pct(f) }}
            className="absolute top-1/2 z-10 -ml-[4px] -mt-[4px] h-[8px] w-[8px] cursor-pointer rounded-full border border-[#9A9A9A] bg-transparent"
          />
        );
      }
      return (
        <button
          key={f}
          type="button"
          onPointerDown={(e) => startDrag(e, s)}
          title={`f${f}${control ? ` · ${control}` : ''} · klik: lompat · Shift: multi · seret: geser`}
          style={{ left: pct(f) }}
          className="absolute top-1/2 z-10 -ml-[6px] -mt-[6px] flex h-[12px] w-[12px] cursor-pointer items-center justify-center"
        >
          <svg width={summary ? 11 : 9} height={summary ? 11 : 9} viewBox="0 0 10 10" aria-hidden="true">
            <path
              d="M5 0.6L9.4 5L5 9.4L0.6 5Z"
              fill={on ? '#FFAF29' : summary ? '#D8D8D8' : '#BFBFBF'}
              stroke={on ? '#FFE2A8' : '#151515'}
              strokeWidth={0.9}
            />
          </svg>
        </button>
      );
    });

  const startTakeDrag = (e: React.PointerEvent, actorId: string, takeId: string, mode: 'move' | 'in' | 'out') => {
    e.stopPropagation();
    if (e.button !== 0) return;
    session.selectTake({ actorId, takeId });
    const trackEl = (e.currentTarget as HTMLElement).closest('[data-track]') as HTMLElement;
    const rect = trackEl.getBoundingClientRect();
    const x0 = e.clientX;
    const orig = structuredClone(session.project.actorAnim?.tracks ?? {});
    let moved = false;
    let lastDf = 0;
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - x0;
      if (!moved && Math.abs(dx) < 3) return;
      if (!moved) {
        moved = true;
        session.pushUndoSnapshot();
        document.body.style.cursor = mode === 'move' ? 'grabbing' : 'ew-resize';
      }
      const df = Math.round((dx / Math.max(1, rect.width)) * duration);
      if (df === lastDf) return;
      lastDf = df;
      if (mode === 'move') session.moveTake(orig, actorId, takeId, df);
      else session.trimTake(orig, actorId, takeId, mode, df);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
      if (!moved) {
        if (actorId !== session.animSel?.actorId) session.selectAnimActor(actorId);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const takeStrips = (actorId: string, tr: ActorAnimTrack | undefined) => {
    const takes = tr?.takes ?? [];
    return takes.flatMap((t) => {
      const on = session.animSelTake?.takeId === t.id;
      const end = takeEnd(t);
      const len = Math.max(1, end - t.f0);
      const w = (len / duration) * 100;
      const rec = t.source === 'scene';
      const els = [
        <div
          key={t.id}
          data-take={t.id}
          onPointerDown={(e) => startTakeDrag(e, actorId, t.id, 'move')}
          title={`${rec ? 'Rekaman scene' : 'Take'} ${t.name} · f${t.f0}–${end}${t.blendIn ? ` · blend masuk ${t.blendIn} f` : ''}${
            t.blendOut ? ` · blend keluar ${t.blendOut} f` : ''
          }${t.hold ? ' · tahan pose terakhir' : ''} · seret: geser · tepi: potong · B: bake · Delete: buang`}
          style={{ left: pct(t.f0), width: `${Math.max(0.4, w)}%` }}
          className={`absolute inset-y-[3px] z-[5] flex cursor-grab items-center overflow-hidden rounded-[3px] border px-1.5 text-[10px] ${
            rec
              ? on
                ? 'border-[#FF9A8C] bg-[#8E3027] text-white'
                : 'border-[#9E3B33] bg-[#5A2422]/90 text-[#F6D2CD]'
              : on
                ? 'border-[#FFC46B] bg-[#8A5A1E] text-white'
                : 'border-[#7A5A2E] bg-[#5A4122]/90 text-[#F3DDB5]'
          }`}
        >
          {!!t.blendIn && (
            <span
              className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-white/35 to-transparent"
              style={{ width: `${Math.min(100, (t.blendIn / len) * 100)}%` }}
            />
          )}
          {!!t.blendOut && (
            <span
              className="pointer-events-none absolute inset-y-0 right-0 bg-gradient-to-l from-white/35 to-transparent"
              style={{ width: `${Math.min(100, (t.blendOut / len) * 100)}%` }}
            />
          )}
          <span
            onPointerDown={(e) => startTakeDrag(e, actorId, t.id, 'in')}
            className="absolute inset-y-0 left-0 z-[1] w-[5px] cursor-ew-resize hover:bg-white/30"
          />
          <span className="relative truncate pl-1">
            {t.link ? '+kuda · ' : ''}
            {t.name}
          </span>
          <span
            onPointerDown={(e) => startTakeDrag(e, actorId, t.id, 'out')}
            className="absolute inset-y-0 right-0 z-[1] w-[5px] cursor-ew-resize hover:bg-white/30"
          />
        </div>,
      ];
      if (t.hold) {
        // ekor "tahan pose": sampai take berikutnya mulai atau akhir scene
        const next = takes.filter((x) => x !== t && x.f0 > end).reduce((m, x) => Math.min(m, x.f0), duration);
        if (next > end + 1) {
          els.push(
            <div
              key={`${t.id}-hold`}
              data-take-hold={t.id}
              title={`Tahan pose terakhir ${t.name}: f${end + 1}–f${next}`}
              style={{ left: pct(end), width: `${((next - end) / duration) * 100}%` }}
              className="pointer-events-auto absolute top-1/2 z-[4] h-0 -translate-y-1/2 border-t-2 border-dashed border-[#9E3B33]/80"
            />
          );
        }
      }
      return els;
    });
  };

  const playhead = <div data-ph="1" style={{ left: pct(session.exactFrame) }} className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[#4772B3]" />;

  const range = (tr: ActorAnimTrack | undefined) => {
    const fs = framesOfTrack(tr);
    if (fs.length < 2) return null;
    return (
      <div
        style={{ left: pct(fs[0]), width: `${((fs[fs.length - 1] - fs[0]) / duration) * 100}%` }}
        className="pointer-events-none absolute inset-y-[7px] rounded-[2px] bg-[#C27A2C]/25"
      />
    );
  };

  return (
    <div className="border-b border-[#181818]">
      <div className="flex h-[20px] bg-[#202020]">
        <div className="sticky left-0 z-20 flex w-[232px] shrink-0 items-center justify-between border-r border-[#161616] bg-[#262626] px-2.5 text-[10.5px] text-[#BDBDBD]">
          <span className="font-medium">Animasi Aktor</span>
          {session.trainAvailable && !shown.some((c) => c.id === TRAIN_ID) && (
            <button
              type="button"
              onClick={() => session.selectAnimActor(TRAIN_ID)}
              title="Pilih kereta No. 27 untuk ditaruh / dianimasikan di rel"
              className="h-[18px] cursor-pointer whitespace-nowrap rounded-[3px] bg-[#383838] px-1.5 text-[10px] text-[#DADADA] hover:bg-[#4C8DF6] hover:text-white"
            >
              + Kereta
            </button>
          )}
          <span className="font-mono text-[9px] text-[#7A7A7A]">
            {session.animSaveState === 'saving' ? 'menyimpan…' : session.animSaveState === 'error' ? 'gagal simpan' : 'keyframe sendi'}
          </span>
        </div>
        <div className="relative flex-1">{playhead}</div>
      </div>

      {shown.length === 0 && (
        <div className="flex h-[22px] bg-[#1B1B1B]">
          <div className="sticky left-0 z-20 w-[232px] shrink-0 border-r border-[#161616] bg-[#222222]" />
          <div className="relative flex flex-1 items-center px-2 text-[10px] text-[#7A8597]">
            Klik aktor/kuda di viewport (atau di Outliner) untuk mulai menganimasikan sendinya.
            {playhead}
          </div>
        </div>
      )}

      {shown.map((c) => {
        const tr = tracks[c.id];
        const isSel = sel?.actorId === c.id;
        const open = expanded[c.id] ?? isSel;
        const lch = tr ? layerCh(tr, session.activeLayer(tr)) : undefined;
        const ctlRows = controlsOf(c.rig).filter(
          (d) =>
            framesOfControl(tr, d.id, lch).length > 0 ||
            !!tr?.contacts?.some((x) => x.control === d.id) ||
            (isSel && session.animControl === d.id)
        );
        const issues = c.rig === 'human' ? stage.animEditor.issuesOf(c.id) : null;
        const layerName = tr && (tr.layers?.length ?? 0) > 0 ? layersOf(tr).find((l) => l.id === session.activeLayer(tr))?.name : null;
        return (
          <div key={c.id}>
            <div className={`flex h-[24px] ${isSel ? 'bg-[#232A36]' : 'bg-[#1E1E1E]'}`}>
              <div
                onClick={() => session.selectAnimActor(c.id)}
                onDoubleClick={() => stage.focusAnimActor(c.id)}
                className={`sticky left-0 z-20 flex w-[232px] shrink-0 cursor-pointer items-center gap-1.5 border-r border-[#161616] px-2 text-[11px] ${
                  isSel ? 'bg-[#334D80] text-white' : 'bg-[#272727] text-[#D0D0D0] hover:bg-[#303030]'
                }`}
                title="Klik: pilih aktor · Dobel-klik: fokus kamera"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpanded((x) => ({ ...x, [c.id]: !open }));
                  }}
                  className="w-3 cursor-pointer text-[9px] text-[#9A9A9A]"
                >
                  {open ? '▾' : '▸'}
                </button>
                <span className={c.rig === 'train' ? 'text-[#F1CB88]' : c.rig === 'horse' ? 'text-[#7FC48F]' : 'text-[#E8A15A]'}>
                  {c.rig === 'train' ? <IconTrain width={12} height={12} /> : c.rig === 'horse' ? <IconHorse width={12} height={12} /> : <IconHuman width={12} height={12} />}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {c.name}
                  {layerName && <span className="ml-1 text-[9.5px] text-[#9DB6DE]">· {layerName}</span>}
                </span>
                <span className="font-mono text-[9px] text-[#8A8A8A]">{framesOfTrack(tr).length} key</span>
              </div>
              <div data-track="1" className="relative flex-1">
                {range(tr)}
                {takeStrips(c.id, tr)}
                {issues &&
                  [...issues].map(([f, list]) => {
                    const crit = list.some((x) => x.sev === 'CRITICAL');
                    return (
                      <button
                        key={'iss' + f}
                        type="button"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          if (c.id !== session.animSel?.actorId) session.selectAnimActor(c.id);
                          session.seek(f);
                          session.selectAnimControl(list[0].control);
                        }}
                        title={`f${f}: ${list.map((x) => x.msg).join(' · ')}`}
                        style={{ left: pct(f) }}
                        className={`absolute bottom-0 z-[6] h-[5px] w-[3px] -ml-[1px] cursor-pointer ${crit ? 'bg-[#FF3B3B]' : 'bg-[#FFA94D]'}`}
                      />
                    );
                  })}
                {diamonds(c.id, null, framesOfTrack(tr), true)}
                {playhead}
              </div>
            </div>
            {open && !!tr?.poseKeys?.length && (
              <div className="flex h-[20px] bg-[#1A1A1A]">
                <div
                  className="sticky left-0 z-20 flex w-[232px] shrink-0 items-center justify-between border-r border-[#161616] bg-[#232323] pl-8 pr-2 text-[10.5px] text-[#E0B67A]"
                  title="Pose lengkap hasil bake take (lapisan dasar). Edit kontrol di atasnya = lapisan offset."
                >
                  <span className="truncate">Pose (bake)</span>
                  <span className="font-mono text-[9px] text-[#8A7A60]">{tr.poseKeys.length}</span>
                </div>
                <div className="relative flex-1">
                  {diamonds(c.id, '__pose', tr.poseKeys.map((k) => k.f), false)}
                  {playhead}
                </div>
              </div>
            )}
            {open &&
              ctlRows.map((d) => {
                const ctlSel = isSel && session.animControl === d.id;
                return (
                  <div key={d.id} className="flex h-[20px] bg-[#1A1A1A]">
                    <div
                      onClick={() => {
                        session.selectAnimActor(c.id);
                        session.selectAnimControl(d.id);
                      }}
                      className={`sticky left-0 z-20 flex w-[232px] shrink-0 cursor-pointer items-center border-r border-[#161616] pl-8 pr-2 text-[10.5px] ${
                        ctlSel ? 'bg-[#2C3E60] text-white' : 'bg-[#232323] text-[#B5B5B5] hover:bg-[#2C2C2C]'
                      }`}
                    >
                      <span className="truncate">{d.label}</span>
                    </div>
                    <div className="relative flex-1">
                      {(tr?.contacts ?? [])
                        .filter((x) => x.control === d.id)
                        .map((x) => {
                          const on = session.animSelContact?.contactId === x.id;
                          return (
                            <div
                              key={x.id}
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                session.selectAnimActor(c.id);
                                session.selectAnimControl(d.id);
                                session.selectAnimContact({ actorId: c.id, contactId: x.id });
                              }}
                              title={`Kontak ${x.space === 'world' ? 'dunia' : 'kuda'} f${x.f0}–${x.f1} · Delete: hapus`}
                              style={{ left: pct(x.f0), width: `${Math.max(0.3, ((x.f1 - x.f0) / duration) * 100)}%` }}
                              className={`absolute inset-y-[5px] z-[4] cursor-pointer rounded-[2px] border ${
                                on ? 'border-[#BFD9FF] bg-[#4A78C2]' : x.space === 'world' ? 'border-[#2E4C7A] bg-[#2E4C7A]/80' : 'border-[#2F6045] bg-[#2F6045]/80'
                              }`}
                            />
                          );
                        })}
                      {diamonds(c.id, d.id, framesOfControl(tr, d.id, lch), false)}
                      {playhead}
                    </div>
                  </div>
                );
              })}
          </div>
        );
      })}
    </div>
  );
}
