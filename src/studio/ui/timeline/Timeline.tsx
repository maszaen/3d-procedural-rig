/**
 * Timeline Studio. Editor (Kamera, Gerak, Look) dan tampilan (Dope Sheet, Graph Editor) berbagi ruler, baris shot,
 * rentang waktu, magnet, dan cara menyeret yang sama.
 *   Alt+scroll perbesar di kursor, Shift+scroll geser waktu ke samping, scroll naik turun, seret klik tengah geser
 *   tampilan.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointer } from 'react';
import { allCamKeyLists, makeCurve } from '../../rigmoFormat';
import type { RigmoSession } from '../../rigmoSession';
import type { RigmoStage } from '../../rigmoStage';
import { BL_MENU_CLS, MenuItem, MenuLabel, MenuSep, Segmented } from '../BlenderWidgets';
import { EaseGrid } from '../EasePicker';
import { useEscape } from '../escape';
import { still, useLive } from '../live';
import type { InspectorTab } from '../RightInspector';
import { CameraRows } from './CameraRows';
import { Graph } from './Graph';
import { Header } from './Header';
import { LookRows } from './LookRows';
import { MotionRows } from './MotionRows';
import { isPinch, LABEL_W, Row, snapFrames, ToolsContext, type EaseRequest, type MenuList, type Tools } from './parts';
import { CLOSEST } from '../../timeline/view';
import { SoundRow } from './SoundRow';
import { DialogRow, GraphicsRow, Ruler, ShotRow, SpeedRow, StoryRow, timecode } from './TopRows';

interface Popup { x: number; y: number }

export const Timeline = still(function Timeline({ session, stage, heightPx, fill = false, onOpenInspectorTab }: {
  session: RigmoSession;
  stage: RigmoStage;
  heightPx: number;
  /** Isi tinggi kontainer (tata letak video tegak). */
  fill?: boolean;
  onOpenInspectorTab: (tab: InspectorTab) => void;
}) {
  const { timeline, project } = session, { view } = timeline;
  // Selama ada yang diseret skalanya tetap. Klip layar penuh bisa memanjangkan film, dan skala yang ikut berubah
  // membuatnya lari menjauhi kursor.
  const [dragging, setDragging] = useState(false);
  if (!dragging) view.setDuration(project.duration, project.id);
  const box = useLive<HTMLElement>(session, {
    now: () => `${timeline.uiKey}|${session.selectedKeys.map((k) => k.keyId)}|${session.animSelKeys.map((k) => `${k.actorId}/${k.control}/${k.frame}`)}`,
    held: () => `${session.editRev}|${session.project.duration}|${session.project.workArea}`,
    // Yang ikut playhead cuma shot yang menyala dan tanda key di playhead. Garis dan angkanya digambar langsung.
    calm: () => {
      const f = session.frame, on = session.activeCameraAtPlayhead.id + session.cuts.findIndex((c) => c.frame > f);
      if (session.playing) return on;
      const key = timeline.mode === 'graph' || session.cameras.some((c) => allCamKeyLists(c).some((l) => l.some((k) => k.frame === f)));
      return `${on}|${key ? f : ''}|${Math.round((session.simCachedUpTo / view.span) * 200)}`;
    },
  });
  const sheet = useRef<HTMLDivElement | null>(null), body = useRef<HTMLDivElement | null>(null), rows = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(800), [gutter, setGutter] = useState(0);
  const [menu, setMenu] = useState<(Popup & { title: string; items: MenuList }) | null>(null);
  const [ease, setEase] = useState<(Popup & { request: EaseRequest; part: string }) | null>(null);
  const [marquee, setMarquee] = useState<[number, number, number, number] | null>(null);
  const close = () => { setMenu(null); setEase(null); };
  useEscape(!!menu || !!ease, close);

  useEffect(() => {
    const ro = new ResizeObserver(() => {
      if (sheet.current) setWidth(Math.max(60, sheet.current.clientWidth));
      if (rows.current) setGutter(rows.current.offsetWidth - rows.current.clientWidth);
    });
    if (sheet.current) ro.observe(sheet.current);
    if (rows.current) ro.observe(rows.current);
    return () => ro.disconnect();
  }, [timeline.mode]);
  useEffect(() => {
    if (!menu && !ease) return;
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [menu, ease]);

  /* Playhead bergerak langsung di layar, tanpa menggambar ulang timeline. Halaman dibalik saat film diputar melewatinya. */
  useEffect(() => {
    let raf = 0, shown = NaN;
    const draw = () => {
      raf = 0;
      if (session.exactFrame === shown || (session.playing && view.follow(session.exactFrame))) return;
      shown = session.exactFrame;
      const x = view.x(shown);
      for (const e of (box.current?.getElementsByClassName('tl-live') ?? []) as HTMLCollectionOf<HTMLElement>) {
        if (e.dataset.ph) {
          e.style.left = `${x * 100}%`;
          e.style.opacity = x < 0 || x > 1 ? '0' : '1';
        } else e.textContent = e.dataset.fr ? String(session.frame) : timecode(session.frame);
      }
    };
    const off = session.subscribe(() => (raf ||= requestAnimationFrame(draw)));
    return () => { off(); cancelAnimationFrame(raf); };
  }, [session, view, box]);

  const frameOf = (clientX: number) => {
    const r = sheet.current!.getBoundingClientRect();
    return view.f0 + ((clientX - r.left) / Math.max(1, r.width)) * view.span;
  };

  /* React memasang listener roda sebagai pasif, jadi browser ikut memperbesar halaman. Pasang sendiri. */
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      // Selama Shift ditahan, browser mengirim putaran roda sebagai geser ke samping.
      const side = Math.abs(e.deltaX) > Math.abs(e.deltaY), turn = side ? e.deltaX : e.deltaY, pinch = isPinch(e);
      if (e.altKey || e.ctrlKey || e.metaKey) {
        e.preventDefault();
        view.zoomAt(frameOf(e.clientX), Math.exp(Math.max(-120, Math.min(120, turn)) * (pinch ? 0.01 : 0.0035)));
      } else if (e.shiftKey || side) {
        e.preventDefault();
        view.pan((turn / Math.max(1, sheet.current!.clientWidth)) * view.span);
      }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [view]);

  let snaps: number[] | undefined;
  const magnet = (f: number, skip?: Set<number>) => {
    snaps ??= snapFrames(session);
    // Sejauh 8 piksel di layar, jadi terasa sama di perbesaran berapa pun.
    let best = f, reach = Math.max(0.5, (8 / Math.max(1, width)) * view.span);
    for (const s of snaps) if (!skip?.has(s) && Math.abs(s - f) < reach) { reach = Math.abs(s - f); best = s; }
    return best;
  };

  const tools: Tools = {
    session, stage, width, openTab: onOpenInspectorTab,
    frameAt(clientX, snap = false) {
      const f = Math.max(0, Math.min(project.duration, frameOf(clientX)));
      return Math.round(snap ? magnet(f) : f);
    },
    drag(e, o) {
      e.stopPropagation();
      if (e.button !== 0) return;
      const x0 = e.clientX, y0 = e.clientY, f0 = frameOf(x0), skip = new Set(o.skip ?? []);
      let moved = false;
      const move = (ev: PointerEvent) => {
        if (!moved) {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 3) return;
          moved = true;
          setDragging(true);
          if (o.undo !== false) session.pushUndoSnapshot();
          o.start?.();
          document.body.style.cursor = o.cursor ?? 'grabbing';
          document.body.style.userSelect = 'none';
        }
        let df = Math.round(frameOf(ev.clientX) - f0);
        if (o.anchor !== undefined && timeline.magnet !== ev.shiftKey) df = Math.round(magnet(o.anchor + df, skip) - o.anchor);
        o.move(df, ev);
      };
      const stop = (ev?: Event) => {
        window.removeEventListener('pointermove', move, true);
        window.removeEventListener('pointerup', stop, true);
        window.removeEventListener('pointercancel', stop, true);
        window.removeEventListener('blur', stop);
        document.body.style.cursor = document.body.style.userSelect = '';
        setDragging(false);
        if (moved) o.end?.();
        else o.click?.(ev as PointerEvent);
      };
      window.addEventListener('pointermove', move, true);
      window.addEventListener('pointerup', stop, true);
      window.addEventListener('pointercancel', stop, true);
      // Tanpa capture: hanya jendela yang ditinggalkan, bukan tombol yang kehilangan fokus.
      window.addEventListener('blur', stop);
    },
    box(e, click) {
      const { clientX: x0, clientY: y0, shiftKey: add } = e;
      tools.drag(e, {
        undo: false,
        cursor: 'crosshair',
        move: (_df, ev) => {
          const r = rows.current!.getBoundingClientRect();
          const x1 = Math.max(r.left + LABEL_W, Math.min(r.right, ev.clientX)), y1 = Math.max(r.top, Math.min(r.bottom, ev.clientY));
          setMarquee([x0, y0, x1, y1]);
          select([...rows.current!.querySelectorAll<HTMLElement>('[data-key]')].filter((k) => {
            const b = k.getBoundingClientRect(), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2;
            return x >= Math.min(x0, x1) && x <= Math.max(x0, x1) && y >= Math.min(y0, y1) && y <= Math.max(y0, y1);
          }).map((k) => JSON.parse(k.dataset.key!)), add);
        },
        end: () => setMarquee(null),
        click: () => {
          if (click) return click();
          if (!add) timeline.clear();
          session.seek(tools.frameAt(x0, add));
        },
      });
    },
    menu(e, title, items) {
      e.preventDefault();
      setEase(null);
      setMenu({ x: e.clientX, y: e.clientY, title, items });
    },
    ease(e, request) {
      setMenu(null);
      setEase({ x: e.clientX, y: e.clientY, request, part: '' });
    },
  };

  /** Pilih key dari kotak pilih, sesuai editor yang terbuka. */
  const select = (found: Array<Record<string, never>>, add: boolean) => {
    if (timeline.editor === 'camera') {
      session.setSelectedKeys(found.flatMap((k) => ('keyId' in k ? [k as never] : session.getCameraKeyRefsAtFrame(k.cameraId, k.frame))), add);
    } else if (timeline.editor === 'motion') session.setAnimSelKeys(found as never, add);
    else {
      timeline.lookKeys = [...(add ? timeline.lookKeys : []), ...(found as never as typeof timeline.lookKeys)].filter((k, i, all) => all.findIndex((x) => x.key === k.key) === i);
      session.notify();
    }
  };

  /** Klik tengah: geser waktu dan baris sekaligus. */
  const pan = (e: ReactPointer) => {
    if (e.button !== 1) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement, top = rows.current?.scrollTop ?? 0;
    let x = e.clientX;
    const y0 = e.clientY;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      view.pan((-(ev.clientX - x) / Math.max(1, width)) * view.span);
      x = ev.clientX;
      if (rows.current && timeline.mode === 'dope') rows.current.scrollTop = top - (ev.clientY - y0);
    };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
  };

  const x = view.x(session.exactFrame), graph = timeline.mode === 'graph', perFrame = width / view.span;
  const name = timeline.editor === 'camera' ? session.selectedCamera.name : timeline.editor === 'motion' ? 'Gerak pemeran' : 'Look scene';
  return (
    <ToolsContext.Provider value={tools}>
      <section
        ref={box}
        data-live="timeline"
        aria-label="Timeline"
        style={fill ? { height: '100%', minHeight: 0 } : { height: heightPx }}
        className="relative flex shrink-0 select-none flex-col bg-[#1D1D1D] text-[#E6E6E6]"
      >
        <Header />
        <div ref={body} onPointerDown={pan} onAuxClick={(e) => e.preventDefault()} className="relative flex min-h-0 flex-1 flex-col">
          <div style={{ paddingRight: gutter }} className="shrink-0 bg-[#1D1D1D]">
            <Ruler label={name} sheetRef={sheet} />
            <ShotRow />
          </div>
          {graph ? <Graph /> : (
            <div ref={rows} className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden">
              {timeline.editor === 'camera' && timeline.shows('speed') && <SpeedRow />}
              {timeline.editor === 'camera' && timeline.shows('graphics') && <GraphicsRow />}
              {timeline.editor !== 'look' && timeline.shows('sound') && <SoundRow />}
              {timeline.editor !== 'look' && timeline.shows('story') && <StoryRow />}
              {timeline.editor === 'camera' ? <CameraRows /> : timeline.editor === 'motion' ? <MotionRows /> : <LookRows />}
              {timeline.editor !== 'look' && timeline.shows('dialog') && <DialogRow />}
              <div className="min-h-[24px] flex-1"><Row h={400} label="" tone="bg-[#1B1B1B]" /></div>
            </div>
          )}
          {/* Satu garis playhead untuk semua baris. Dari dekat, tiap frame punya garisnya sendiri. */}
          <div className="pointer-events-none absolute inset-y-0 z-30 overflow-hidden" style={{ left: LABEL_W, right: graph ? 0 : gutter }}>
            {perFrame >= 18 && <div data-frame-grid="1" style={{ backgroundSize: `${perFrame}px 100%`, backgroundPositionX: `${-(view.f0 % 1) * perFrame}px` }} className="absolute inset-x-0 bottom-0 top-[25px] bg-[linear-gradient(to_right,rgba(255,255,255,0.055)_1px,transparent_1px)]" />}
            <div data-ph="1" style={{ left: `${x * 100}%`, opacity: x < 0 || x > 1 ? 0 : 1 }} className="tl-live absolute inset-y-0 flex -translate-x-1/2 flex-col items-center">
              <div data-fr="1" className="tl-live mt-[2px] rounded-[3px] bg-[#4772B3] px-1.5 py-[2px] text-[10px] font-medium tabular-nums leading-none text-white">{session.frame}</div>
              <div className="w-[1.5px] flex-1 bg-[#4772B3]" />
            </div>
          </div>
        </div>
        <TimeBar session={session} />

        {menu && (
          <div
            role="menu"
            onPointerDown={(e) => e.stopPropagation()}
            style={{ left: Math.max(4, Math.min(window.innerWidth - 256, menu.x)), ...(menu.y > window.innerHeight / 2 ? { bottom: Math.max(4, window.innerHeight - menu.y + 4) } : { top: menu.y + 4 }), maxHeight: Math.max(menu.y, window.innerHeight - menu.y) - 16 }}
            className={`fixed z-[60] w-[250px] overflow-y-auto ${BL_MENU_CLS}`}
          >
            <MenuLabel>{menu.title}</MenuLabel>
            {menu.items.map((it, i) => (it === '-' ? <MenuSep key={i} /> : it && (
              <MenuItem key={i} disabled={it.disabled} label={<span className={it.danger ? 'text-[#F09898]' : ''}>{it.label}</span>} meta={it.meta} onClick={() => { setMenu(null); it.run(); }} />
            )))}
          </div>
        )}
        {ease && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            style={{ left: Math.max(8, Math.min(window.innerWidth - 332, ease.x - 160)), ...(ease.y > window.innerHeight / 2 ? { bottom: window.innerHeight - ease.y + 14 } : { top: ease.y + 14 }) }}
            className={`fixed z-[60] w-[324px] !p-[8px] ${BL_MENU_CLS}`}
          >
            <div className="mb-[6px] flex items-center justify-between">
              <span>{ease.request.title}</span>
              <button type="button" onClick={() => { setEase(null); timeline.open(timeline.editor, 'graph'); }} className="cursor-pointer text-[#7FA7E6] hover:underline">Graph Editor</button>
            </div>
            {ease.request.parts && <div className="mb-[6px]"><Segmented items={ease.request.parts} value={ease.part} onChange={(part) => setEase({ ...ease, part })} /></div>}
            <EaseGrid allowSmoothPath={ease.request.smooth} current={ease.request.current(ease.part) ?? (ease.request.smooth && timeline.editor === 'motion' ? makeCurve('smoothPath') : null)} onPick={(id) => { ease.request.pick(ease.part, makeCurve(id)); setEase({ ...ease }); }} />
          </div>
        )}
        {marquee && <div style={{ left: Math.min(marquee[0], marquee[2]), top: Math.min(marquee[1], marquee[3]), width: Math.abs(marquee[2] - marquee[0]), height: Math.abs(marquee[3] - marquee[1]) }} className="pointer-events-none fixed z-50 border border-[#4772B3] bg-[#4772B3]/25" />}
      </section>
    </ToolsContext.Provider>
  );
});

/** Bar bawah: bagian yang terlihat dari seluruh scene. Seret untuk menggeser, tarik ujungnya untuk memperbesar. */
function TimeBar({ session }: { session: RigmoSession }) {
  const { view } = session.timeline, d = session.project.duration, ref = useRef<HTMLDivElement | null>(null);
  if (view.isWhole) return null;
  const grab = (edge: 'move' | 'start' | 'end') => (e: ReactPointer) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const el = e.currentTarget as HTMLElement, x0 = e.clientX, { f0, f1 } = view, per = d / Math.max(1, ref.current!.clientWidth);
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const df = (ev.clientX - x0) * per;
      if (edge === 'move') view.moveTo(f0 + df, f1 + df);
      else if (edge === 'start') view.moveTo(Math.min(f1 - CLOSEST, f0 + df), f1);
      else view.moveTo(f0, Math.max(f0 + CLOSEST, f1 + df));
    };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
  };
  const a = Math.max(0, view.f0 / d) * 100, b = Math.min(1, view.f1 / d) * 100;
  return (
    <div className="flex h-[10px] shrink-0 bg-[#202020]">
      <div style={{ width: LABEL_W }} className="shrink-0" />
      <div ref={ref} onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(), at = ((e.clientX - r.left) / r.width) * d; view.moveTo(at - view.span / 2); }} className="relative min-w-0 flex-1">
        <div title="Bagian scene yang terlihat. Seret untuk menggeser, tarik ujungnya untuk memperbesar" onPointerDown={grab('move')} style={{ left: `${a}%`, width: `${Math.max(0.6, b - a)}%` }} className="absolute inset-y-[2px] cursor-grab rounded-[3px] bg-[#5A5A5A] hover:bg-[#6E6E6E]">
          <span onPointerDown={grab('start')} className="absolute inset-y-0 -left-[3px] w-[8px] cursor-ew-resize rounded-[3px] bg-[#8A8A8A]" />
          <span onPointerDown={grab('end')} className="absolute inset-y-0 -right-[3px] w-[8px] cursor-ew-resize rounded-[3px] bg-[#8A8A8A]" />
        </div>
      </div>
    </div>
  );
}
