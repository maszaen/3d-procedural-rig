/**
 * Graph Editor untuk kamera, gerak, dan look. Garis = nilai sebenarnya tiap frame, titik = key.
 *   Seret titik: waktu dan nilai (Shift mengunci satu arah). Seret gagang: bentuk kurvanya.
 *   Klik ganda: tambah titik. Scroll: naik turun. Ctrl+scroll: perbesar nilai. Alt+scroll: perbesar waktu. Shift+scroll: geser waktu.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { makeCurve, type BezierTuple, type CurveSpec } from '../../rigmoFormat';
import { FPS } from '../../scene';
import { find, type Channel, type PointRef } from '../../timeline/channels';
import { rulerStep } from '../../timeline/view';
import { BlenderCheck, BlenderScrub, Btn } from '../BlenderWidgets';
import { EASES, EaseThumb, nameOf } from '../EasePicker';
import { isPinch, LABEL_W, useTools } from './parts';

const PAD = 14;
const round = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(1) : v.toFixed(2));
function nice(range: number, lines: number) {
  const raw = range / Math.max(1, lines), p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}
const same = (a: PointRef, b: PointRef) => a.ch === b.ch && a.id === b.id;

/** Kotak Nilai: satuan per piksel mouse untuk kanal tanpa batas atas dan bawah. */
const PER_PX: Record<string, number> = { m: 0.01, '°': 0.12, EV: 0.005, Hz: 0.02 };

export function Graph() {
  const tools = useTools(), { session, stage, width } = tools, { timeline, project } = session, { view, points: sel } = timeline;
  const source = timeline.source(), scope = `${timeline.editor}|${timeline.editor === 'camera' ? session.selectedCamera.id : timeline.editor === 'motion' ? `${session.animSel?.actorId}|${session.animControl}` : ''}`;
  const [shown, setShown] = useState<{ scope: string; ids: string[] } | null>(null);
  /** Rentang nilai yang diatur sendiri. null = memuat semua kurva. */
  const [range, setRange] = useState<[number, number] | null>(null);
  const [height, setHeight] = useState(160);
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const [marquee, setMarquee] = useState<[number, number, number, number] | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  /** Selama menyeret, skala tiap kanal tidak ikut berubah. */
  const frozen = useRef<{ lims: Map<string, [number, number]>; range: [number, number] } | null>(null);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setHeight(Math.max(60, e.contentRect.height)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const moves = (c: Channel) => c.points.some((p) => Math.abs(p.v - c.points[0].v) > 1e-4);
  const ids = useMemo(() => {
    const mine = shown?.scope === scope ? shown.ids.filter((id) => source.channels.some((c) => c.id === id)) : [];
    if (mine.length) return mine;
    // Bawaan: kanal yang nilainya berubah. Yang diam cuma menambah garis datar.
    const live = source.channels.filter(moves).map((c) => c.id);
    return live.length ? live : source.channels.slice(0, 3).map((c) => c.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, scope, source]);
  const chans = source.channels.filter((c) => ids.includes(c.id));
  /** Muat semua titik kurva yang terlihat, waktu dan nilainya. */
  const fit = () => {
    const fs = chans.flatMap((c) => c.points.map((p) => p.f)), a = Math.min(...fs), b = Math.max(...fs), shot = session.activeShotSpan();
    setRange(null);
    if (b > a) view.show(a, b);
    else if (shot) view.show(shot.start, shot.last);
  };
  // Baru dibuka dan titiknya berdesakan di seluruh scene: langsung perbesar ke titik-titiknya.
  useEffect(() => {
    if (view.isWhole) fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const show = (next: string[]) => { setShown({ scope, ids: next }); setRange(null); };
  const equal = timeline.normalize && chans.length > 1;

  /* ───────── garis ───────── */
  const lines = useMemo(() => {
    const step = Math.max(view.span / Math.max(60, width / 3), 0.05), fs = new Set<number>();
    const a = Math.max(0, view.f0), b = Math.min(project.duration, view.f1);
    for (let f = a; f < b; f += step) fs.add(f);
    fs.add(b);
    // Tepat sebelum dan di key, supaya lompatan "tahan" tegak lurus.
    for (const c of chans) for (const p of c.points) if (p.f >= a && p.f <= b) fs.add(p.f).add(Math.max(a, p.f - 1e-3));
    const frames = [...fs].sort((x, y) => x - y);
    const vals = source.sample(ids, frames);
    return new Map(ids.map((id, i) => [id, { frames, vals: vals[i] }]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, ids, view.f0, view.f1, width, project.duration]);

  const lims = frozen.current?.lims ?? new Map(chans.map((c): [string, [number, number]] => {
    const vs = [...c.points.map((p) => p.v), ...(lines.get(c.id)?.vals ?? [])].filter(Number.isFinite);
    const lo = Math.min(...vs), hi = Math.max(...vs);
    return [c.id, hi - lo < 1e-4 ? [lo - 0.5, hi + 0.5] : [lo, hi]];
  }));
  const auto = (): [number, number] => {
    if (equal || !chans.length) return [-0.06, 1.06];
    const all = [...lims.values()], lo = Math.min(...all.map((l) => l[0])), hi = Math.max(...all.map((l) => l[1])), pad = (hi - lo) * 0.08;
    return [lo - pad, hi + pad];
  };
  const [lo, hi] = frozen.current?.range ?? range ?? auto();
  const X = (f: number) => view.x(f) * width;
  const plot = (ch: string, v: number) => (equal ? (v - lims.get(ch)![0]) / (lims.get(ch)![1] - lims.get(ch)![0]) : v);
  const Y = (ch: string, v: number) => PAD + (1 - (plot(ch, v) - lo) / (hi - lo)) * (height - 2 * PAD);
  /** Nilai per piksel ke atas. */
  const perPx = (ch: string) => ((hi - lo) / (height - 2 * PAD)) * (equal ? lims.get(ch)![1] - lims.get(ch)![0] : 1);
  const V = (ch: string, y: number) => {
    const p = lo + (1 - (y - PAD) / (height - 2 * PAD)) * (hi - lo);
    return equal ? lims.get(ch)![0] + p * (lims.get(ch)![1] - lims.get(ch)![0]) : p;
  };
  const freeze = () => (frozen.current = { lims: new Map(lims), range: [lo, hi] });
  const local = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const touched = () => timeline.editor === 'camera' && stage.camManager.invalidatePaths();

  /* ───────── scroll ───────── */
  const live = useRef({ lo, hi, height });
  live.current = { lo, hi, height };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (e.altKey || e.shiftKey || isPinch(e) || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // waktu: urusan timeline
      e.preventDefault();
      e.stopPropagation();
      const { lo: a, hi: b, height: h } = live.current, inner = h - 2 * PAD;
      if (e.ctrlKey || e.metaKey) {
        const at = a + (1 - (e.clientY - el.getBoundingClientRect().top - PAD) / inner) * (b - a), k = Math.exp(e.deltaY * 0.0016);
        setRange([at - (at - a) * k, at + (b - at) * k]);
      } else {
        const d = (e.deltaY / inner) * (b - a) * -1;
        setRange([a + d, b + d]);
      }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);
  useEffect(() => setRange(null), [scope, equal]);

  /* ───────── titik ───────── */
  const grabPoint = (e: React.PointerEvent, ref: PointRef) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const on = sel.some((r) => same(r, ref));
    if (e.shiftKey) return timeline.pick(on ? sel.filter((r) => !same(r, ref)) : [...sel, ref]);
    const group = on ? sel : [ref], at = find(source, ref)!;
    if (!on) timeline.pick(group);
    freeze();
    const d = source.drag(group), y0 = e.clientY, x0 = e.clientX;
    let lock: 'f' | 'v' | null = null, last = 0;
    tools.drag(e, {
      anchor: at.p.f,
      skip: group.flatMap((r) => find(source, r)?.p.f ?? []),
      move: (df, ev) => {
        const dy = ev.clientY - y0;
        if (!ev.shiftKey) lock = null;
        else lock ??= Math.abs(ev.clientX - x0) > Math.abs(dy) ? 'f' : 'v';
        const t = lock === 'v' ? 0 : df, up = lock === 'f' || Math.abs(dy) < 3 ? 0 : -dy;
        last = t;
        d.move(t, (ch) => up * perPx(ch));
        touched();
        const v = at.p.v + (at.p.locked ? 0 : up * perPx(ref.ch));
        setTip({ ...local(ev), text: `${at.ch.label}: ${round(v)}${at.ch.unit ? ` ${at.ch.unit}` : ''}, frame ${at.p.f + t}` });
      },
      end: () => {
        frozen.current = null;
        setTip(null);
        timeline.pick(d.refs(last));
      },
      click: () => {
        frozen.current = null;
        session.seek(at.p.f);
      },
    });
  };

  /** Gagang sebuah ruas sebagai bezier. Kurva halus otomatis dihitung dari kemiringannya. */
  const bezierOf = (c: Channel, i: number): BezierTuple | null => {
    const a = c.points[i], b = c.points[i + 1], curve = c.curves[i];
    if (!a || !b || curve?.preset === 'hold') return null;
    if (curve) return curve.preset === 'linear' ? [1 / 3, 1 / 3, 2 / 3, 2 / 3] : curve.bezier;
    const dv = b.v - a.v, span = b.f - a.f, h = span / 200;
    if (Math.abs(dv) < 1e-6) return [1 / 3, 0, 2 / 3, 1];
    const [[, up, , dn]] = source.sample([c.id], [a.f, a.f + h, b.f - 1e-3, b.f - h]);
    return [1 / 3, ((up - a.v) / h) * (span / 3) / dv, 2 / 3, 1 - ((b.v - dn) / h) * (span / 3) / dv];
  };
  const grabHandle = (e: React.PointerEvent, c: Channel, i: number, side: 0 | 1, bz: BezierTuple) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    freeze();
    const a = c.points[i], b = c.points[i + 1], dv = b.v - a.v, span = b.f - a.f;
    tools.drag(e, {
      move: (_df, ev) => {
        const { x, y } = local(ev), next = [...bz] as BezierTuple;
        next[side ? 2 : 0] = +Math.max(0, Math.min(1, (view.f0 + (x / width) * view.span - a.f) / span)).toFixed(3);
        // Ruas datar tidak punya tinggi untuk dibentuk.
        if (Math.abs(dv) > 1e-6) next[side ? 3 : 1] = +Math.max(-3, Math.min(4, (V(c.id, y) - a.v) / dv)).toFixed(3);
        source.setCurve([{ ch: c.id, id: a.id }], { preset: 'custom', bezier: next });
        touched();
      },
      end: () => {
        frozen.current = null;
        session.notify();
      },
      click: () => (frozen.current = null),
    });
  };

  const pressEmpty = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const s = local(e), base = e.shiftKey ? sel : [];
    const hits = (x0: number, y0: number, x1: number, y1: number) => chans.flatMap((c) => c.points.filter((p) => {
      const x = X(p.f), y = Y(c.id, p.v);
      return x >= Math.min(x0, x1) && x <= Math.max(x0, x1) && y >= Math.min(y0, y1) && y <= Math.max(y0, y1);
    }).map((p) => ({ ch: c.id, id: p.id })));
    tools.drag(e, {
      undo: false,
      cursor: 'crosshair',
      move: (_d, ev) => {
        const p = local(ev);
        setMarquee([s.x, s.y, p.x, p.y]);
        const got = hits(s.x, s.y, p.x, p.y);
        timeline.pick([...base, ...got.filter((g) => !base.some((b) => same(b, g)))]);
      },
      end: () => setMarquee(null),
      click: () => !e.shiftKey && timeline.pick([]),
    });
  };

  const addAt = (e: React.MouseEvent) => {
    const { x, y } = local(e), f = Math.max(0, Math.min(project.duration, Math.round(view.f0 + (x / width) * view.span)));
    if (!chans.length) return;
    const now = source.sample(chans.map((c) => c.id), [f]).map((v) => v[0]);
    const near = chans.reduce((b, c, i) => (Math.abs(Y(c.id, now[i]) - y) < Math.abs(Y(chans[b].id, now[b]) - y) ? i : b), 0), c = chans[near];
    session.pushUndoSnapshot();
    source.add(c.id, f, Math.abs(Y(c.id, now[near]) - y) < 12 ? now[near] : V(c.id, y));
    touched();
    const made = timeline.source().channels.find((q) => q.id === c.id)?.points.find((p) => p.f === f);
    if (made) timeline.pick([{ ch: c.id, id: made.id }]);
  };

  /* ───────── tampilan ───────── */
  const active = sel.length ? find(source, sel[sel.length - 1]) : null, axis = active?.ch ?? (chans.length === 1 ? chans[0] : null);
  const step = nice(hi - lo, Math.max(2, height / 38)), rows: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) rows.push(+v.toFixed(6));
  const tick = rulerStep(view.span / Math.max(1, width), FPS), cols: number[] = [];
  for (let f = Math.max(0, Math.ceil(view.f0 / tick) * tick); f <= Math.min(project.duration, view.f1); f += tick) cols.push(f);
  const groups = [...new Set(source.channels.map((c) => c.group))];
  const at = source.channels.length ? source.sample(source.channels.map((c) => c.id), [session.exactFrame]).map((v) => v[0]) : [];
  const setPoint = (df: number, v: number | null) => {
    if (!active) return;
    source.drag(sel).move(df, (ch) => (v === null || ch !== active.ch.id ? 0 : v - active.p.v));
    touched();
  };

  return (
    <div className="flex min-h-0 flex-1">
      <div style={{ width: LABEL_W }} className="flex shrink-0 flex-col overflow-y-auto border-r border-[#161616] bg-[#252525] pb-1 text-[11px]">
        {!source.channels.length && (
          <p className="p-3 leading-[17px] text-[#9E9E9E]">
            {timeline.editor === 'camera' ? 'Kamera ini belum punya key. Tekan I untuk memasang yang pertama.' : timeline.editor === 'motion' ? 'Pilih orang, kuda, atau kereta yang punya key.' : 'Belum ada slider beranimasi. Klik titik di samping slider pada tab Look.'}
          </p>
        )}
        {groups.map((g) => {
          const list = source.channels.filter((c) => c.group === g), all = list.every((c) => ids.includes(c.id));
          return (
            <div key={g}>
              <button type="button" title="Tampilkan kelompok ini saja" onClick={() => show(all && ids.length === list.length ? source.channels.map((c) => c.id) : list.map((c) => c.id))} className="flex h-[20px] w-full cursor-pointer items-center px-2 text-[10.5px] text-[#9E9E9E] hover:text-white">
                {g}
              </button>
              {list.map((c) => {
                const on = ids.includes(c.id);
                return (
                  <div key={c.id} className={`flex h-[20px] items-center gap-1.5 pl-2 pr-1 ${active?.ch.id === c.id ? 'bg-[#334D80]' : 'hover:bg-[#2F2F2F]'}`}>
                    <button
                      type="button"
                      aria-label={`${on ? 'Sembunyikan' : 'Tampilkan'} ${c.label}`}
                      title={on ? 'Sembunyikan' : 'Tampilkan'}
                      onClick={() => show(on ? ids.filter((i) => i !== c.id) : [...ids, c.id])}
                      className="h-[10px] w-[10px] shrink-0 cursor-pointer rounded-[2px] border"
                      style={{ borderColor: c.color, background: on ? c.color : 'transparent' }}
                    />
                    <button type="button" title="Tampilkan kanal ini saja" onClick={() => show([c.id])} className={`min-w-0 flex-1 cursor-pointer truncate text-left ${on ? 'text-[#E6E6E6]' : 'text-[#8A8A8A]'}`}>
                      {c.label}
                    </button>
                    <span className="shrink-0 tabular-nums text-[10px] text-[#9A9A9A]">{round(at[source.channels.indexOf(c)] ?? 0)}{c.unit}</span>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-[26px] shrink-0 items-center gap-[6px] overflow-hidden border-b border-[#161616] bg-[#262626] px-2 text-[11px]">
          <span className="shrink-0 text-[#9E9E9E]">Kurva</span>
          <div className="flex shrink-0 items-center gap-px">
            {EASES.map((k) => {
              const cur = active?.ch.curves[active.i], on = !!active && (cur ? cur.preset === k.id : k.id === 'smoothPath');
              return (
                <button
                  key={k.id}
                  type="button"
                  disabled={!sel.length}
                  title={`${k.label}: ${k.hint}`}
                  onClick={() => { timeline.setCurve(makeCurve(k.id)); touched(); }}
                  className={`cursor-pointer rounded-[2px] p-px disabled:cursor-default disabled:opacity-35 ${on ? 'bg-[#4772B3]' : 'hover:bg-[#4A4A4A]'}`}
                >
                  <EaseThumb curve={makeCurve(k.id)} w={24} h={17} />
                </button>
              );
            })}
          </div>
          {active ? (
            <>
              <div className="w-[88px] shrink-0"><BlenderScrub label="Frame" value={active.p.f} min={0} max={project.duration} step={1} digits={0} slider={false} onDragStart={() => session.pushUndoSnapshot()} onChange={(f) => setPoint(Math.round(f) - active.p.f, null)} /></div>
              <div className="w-[118px] shrink-0">
                <BlenderScrub label="Nilai" value={active.p.v} min={active.ch.min ?? -1e6} max={active.ch.max ?? 1e6} step={0.01} digits={2} unit={active.ch.unit && ` ${active.ch.unit}`} slider={false} perPx={active.ch.min !== undefined && active.ch.max !== undefined ? undefined : PER_PX[active.ch.unit] ?? 0.01} disabled={active.p.locked} onDragStart={() => session.pushUndoSnapshot()} onChange={(v) => setPoint(0, v)} />
              </div>
              <span className="truncate text-[#8A8A8A]">{sel.length > 1 ? `${sel.length} titik` : active.ch.curves[active.i] ? nameOf(active.ch.curves[active.i] as CurveSpec) : 'Halus otomatis'}</span>
            </>
          ) : (
            <span className="truncate text-[#7A7A7A]">Klik titik untuk mengatur. Klik ganda untuk menambah titik</span>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {chans.length > 1 && <BlenderCheck label="Samakan tinggi" hint="Setiap kurva mengisi tinggi yang sama, walau satuannya berbeda" checked={timeline.normalize} onChange={(v) => timeline.set({ normalize: v })} />}
            <Btn title="Muat semua kurva di layar" onClick={fit}>Muat semua</Btn>
          </div>
        </div>

        <div ref={box} onPointerDown={pressEmpty} onDoubleClick={addAt} onContextMenu={(e) => e.preventDefault()} className="relative min-h-0 flex-1 cursor-crosshair overflow-hidden bg-[#1C1C1C]">
          <svg width={width} height={height} className="absolute inset-0">
            {cols.map((f) => <line key={`c${f}`} x1={X(f)} x2={X(f)} y1={0} y2={height} stroke="#262626" />)}
            {rows.map((v) => {
              const y = PAD + (1 - (v - lo) / (hi - lo)) * (height - 2 * PAD);
              const val = equal ? (axis && lims.has(axis.id) ? lims.get(axis.id)![0] + v * (lims.get(axis.id)![1] - lims.get(axis.id)![0]) : null) : v;
              return (
                <g key={`r${v}`}>
                  <line x1={0} x2={width} y1={y} y2={y} stroke={v === 0 && !equal ? '#3A3A3A' : '#262626'} />
                  {val !== null && <text x={5} y={y - 3} fontSize={9.5} fill={axis?.color ?? '#7A7A7A'}>{round(val)}{axis?.unit ?? (chans.every((c) => c.unit === chans[0].unit) ? chans[0]?.unit : '')}</text>}
                </g>
              );
            })}
            {/* Di luar scene */}
            <rect x={0} y={0} width={Math.max(0, X(0))} height={height} fill="#000" opacity={0.28} />
            <rect x={X(project.duration)} y={0} width={Math.max(0, width - X(project.duration))} height={height} fill="#000" opacity={0.28} />

            {chans.map((c) => {
              const l = lines.get(c.id);
              return l && (
                <polyline key={c.id} fill="none" stroke={c.color} strokeWidth={active?.ch.id === c.id ? 2.2 : 1.6} strokeLinejoin="round" opacity={active && active.ch.id !== c.id ? 0.55 : 1}
                  points={l.frames.map((f, i) => `${X(f).toFixed(1)},${Y(c.id, l.vals[i]).toFixed(1)}`).join(' ')} />
              );
            })}

            {/* Gagang ruas di kiri dan kanan titik terpilih */}
            {sel.map((r) => {
              const p = find(source, r);
              if (!p || !ids.includes(r.ch)) return null;
              return ([[p.i, 0], [p.i - 1, 1]] as const).map(([i, side]) => {
                const a = p.ch.points[i], b = p.ch.points[i + 1], bz = i >= 0 ? bezierOf(p.ch, i) : null;
                if (!a || !b || !bz) return null;
                const own = side ? b : a, hx = X(a.f + bz[side ? 2 : 0] * (b.f - a.f)), hy = Y(p.ch.id, a.v + bz[side ? 3 : 1] * (b.v - a.v));
                return (
                  <g key={`${r.ch}${r.id}${side}`}>
                    <line x1={X(own.f)} y1={Y(p.ch.id, own.v)} x2={hx} y2={hy} stroke="#FFAF29" strokeWidth={1.1} opacity={0.85} />
                    <rect x={hx - 3.5} y={hy - 3.5} width={7} height={7} rx={1.5} fill="#1C1C1C" stroke="#FFAF29" strokeWidth={1.5} />
                    <circle cx={hx} cy={hy} r={10} fill="transparent" className="cursor-grab" onPointerDown={(e) => grabHandle(e, p.ch, i, side, bz)}><title>Seret untuk membentuk kurva</title></circle>
                  </g>
                );
              });
            })}

            {chans.map((c) => c.points.map((p) => {
              if (!view.sees(p.f)) return null;
              const ref = { ch: c.id, id: p.id }, on = sel.some((r) => same(r, ref)), x = X(p.f), y = Y(c.id, p.v);
              return (
                <g
                  key={c.id + p.id}
                  className="cursor-grab"
                  onPointerDown={(e) => grabPoint(e, ref)}
                  onDoubleClick={(e) => e.stopPropagation()}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!on) timeline.pick([ref]);
                    tools.menu(e, `${c.label}, frame ${p.f}`, [
                      ...EASES.slice(0, 8).map((k) => ({ label: k.label, run: () => { timeline.setCurve(makeCurve(k.id)); touched(); } })),
                      '-',
                      { label: 'Hapus titik', meta: 'Del', danger: true, run: () => timeline.remove() },
                    ]);
                  }}
                >
                  <circle cx={x} cy={y} r={10} fill="transparent" />
                  <circle cx={x} cy={y} r={on ? 5 : 4} fill={p.pin || p.locked ? '#1C1C1C' : on ? '#FFAF29' : c.color} stroke={on ? '#fff' : p.pin || p.locked ? c.color : '#141414'} strokeWidth={1.4} />
                  <title>{`${c.label}: ${round(p.v)} ${c.unit}, frame ${p.f}${p.locked ? '. Nilainya mengikuti objek' : ''}`}</title>
                </g>
              );
            }))}
            {marquee && <rect x={Math.min(marquee[0], marquee[2])} y={Math.min(marquee[1], marquee[3])} width={Math.abs(marquee[2] - marquee[0])} height={Math.abs(marquee[3] - marquee[1])} fill="#4772B3" fillOpacity={0.22} stroke="#4772B3" />}
          </svg>
          {tip && <div style={{ left: Math.min(width - 190, tip.x + 14), top: Math.max(4, tip.y - 30) }} className="pointer-events-none absolute z-30 whitespace-nowrap rounded-[4px] bg-[#101010]/90 px-2 py-1 text-[11px] tabular-nums text-white">{tip.text}</div>}
        </div>
      </div>
    </div>
  );
}
