/** Bagian bersama semua editor timeline: pemetaan waktu ke layar, magnet, menyeret, kotak pilih, baris, dan titik key. */
import { createContext, useContext, useState, type CSSProperties, type MouseEvent as ReactMouse, type PointerEvent as ReactPointer, type ReactNode } from 'react';
import { cutEndFrame, allCamKeyLists, type CurveSpec } from '../../rigmoFormat';
import type { RigmoSession } from '../../rigmoSession';
import type { RigmoStage } from '../../rigmoStage';
import { framesOfTrack } from '../../anim/animRig';
import type { InspectorTab } from '../RightInspector';

export const LABEL_W = 232;

let ctrl = false;
for (const [type, on] of [['keydown', true], ['keyup', false]] as const) window.addEventListener(type, (e) => { if (e.key === 'Control') ctrl = on; }, true);
window.addEventListener('blur', () => (ctrl = false));
/** Cubitan di touchpad sampai sebagai Ctrl+scroll, padahal Ctrl tidak ditekan. */
export const isPinch = (e: WheelEvent) => e.ctrlKey && !ctrl;

export interface MenuEntry {
  label: string;
  meta?: string;
  danger?: boolean;
  disabled?: boolean;
  run: () => void;
}
export type MenuList = Array<MenuEntry | '-' | false | null | undefined>;

export interface EaseRequest {
  title: string;
  /** Pilihan bagian, mis. Lokasi dan Rotasi. */
  parts?: Array<{ id: string; label: string }>;
  current: (part: string) => CurveSpec | null;
  pick: (part: string, curve: CurveSpec) => void;
  /** `smoothPath` berarti melewati semua key tanpa berhenti. */
  smooth: boolean;
}

export interface DragOptions {
  /** Frame asal yang dipegang. Magnet menempelkan frame ini. */
  anchor?: number;
  /** Frame yang ikut bergerak, supaya tidak menempel ke dirinya sendiri. */
  skip?: Iterable<number>;
  /** Sebelum gerakan pertama. Snapshot undo sudah disimpan. */
  start?: () => void;
  move: (df: number, e: PointerEvent) => void;
  end?: () => void;
  /** Dilepas tanpa digeser. */
  click?: (e: PointerEvent) => void;
  cursor?: string;
  undo?: boolean;
}

export interface Tools {
  session: RigmoSession;
  stage: RigmoStage;
  /** Lebar area waktu di layar. */
  width: number;
  frameAt: (clientX: number, magnet?: boolean) => number;
  drag: (e: ReactPointer, o: DragOptions) => void;
  /** Tekan di area kosong: klik memindah playhead, seret memilih key di dalam kotak. */
  box: (e: ReactPointer, click?: () => void) => void;
  menu: (e: ReactMouse | ReactPointer, title: string, items: MenuList) => void;
  ease: (e: ReactMouse, r: EaseRequest) => void;
  openTab: (tab: InspectorTab) => void;
}
export const ToolsContext = createContext<Tools>(null as unknown as Tools);
export const useTools = () => useContext(ToolsContext);

/** Posisi dan lebar dalam persen dari area waktu. */
export function place(session: RigmoSession, f0: number, f1?: number): CSSProperties {
  const { view } = session.timeline, left = `${view.x(f0) * 100}%`;
  return f1 === undefined ? { left } : { left, width: `${Math.max(0, (f1 - f0) / view.span) * 100}%` };
}

/** Semua frame yang menarik magnet. */
export function snapFrames(session: RigmoSession): number[] {
  const { project: p } = session, out = new Set<number>([0, p.duration, session.frame, ...p.workArea]);
  session.cuts.forEach((c, i) => out.add(c.frame).add(cutEndFrame(session.cuts, i, p.duration)));
  for (const list of allCamKeyLists(session.selectedCamera)) for (const k of list) out.add(k.frame);
  for (const k of p.aiStage.keys) if (k.kind !== 'move' && k.kind !== 'pose' && k.kind !== 'horseMove') out.add(k.frame);
  for (const fx of p.aiStage.fx ?? []) out.add(fx.f0);
  for (const { track } of session.sounds) out.add(track.f0).add(track.f1);
  for (const w of session.timeWarps) out.add(w.f0).add(w.f1);
  if (session.animSel) for (const f of framesOfTrack(session.animTrack(session.animSel.actorId))) out.add(f);
  for (const ks of Object.values(session.look.data.keys ?? {})) for (const k of ks ?? []) out.add(k.f);
  for (const c of [...(session.look.data.clips ?? []), ...session.motionClips]) out.add(c.f0).add(c.f1);
  return [...out];
}

/** Satu baris: nama di kiri, isi di area waktu kanan. */
export function Row({ label, right, depth = 0, h = 22, on, tone = 'bg-[#1E1E1E]', title, onLabel, onLabelDouble, children, onDoubleClick, onContextMenu, empty }: {
  label: ReactNode;
  right?: ReactNode;
  depth?: 0 | 1 | 2;
  h?: number;
  on?: boolean;
  tone?: string;
  title?: string;
  onLabel?: () => void;
  onLabelDouble?: () => void;
  children?: ReactNode;
  onDoubleClick?: (e: ReactMouse) => void;
  onContextMenu?: (e: ReactMouse) => void;
  /** Klik di area kosong selain memindah playhead. */
  empty?: () => void;
}) {
  const tools = useTools();
  return (
    <div className="flex shrink-0 border-b border-[#181818]" style={{ height: h }}>
      <div
        title={title}
        onClick={onLabel}
        onDoubleClick={onLabelDouble}
        style={{ width: LABEL_W, paddingLeft: 8 + depth * 14 }}
        className={`flex shrink-0 items-center justify-between gap-1.5 border-r border-[#161616] pr-2 text-[11px] ${onLabel ? 'cursor-pointer' : ''} ${
          on ? 'bg-[#334D80] text-white' : depth ? 'bg-[#252525] text-[#C4C4C4]' : 'bg-[#2A2A2A] text-[#DFDFDF]'
        } ${onLabel && !on ? 'hover:bg-[#323232]' : ''}`}
      >
        <span className="flex min-w-0 items-center gap-1.5">{label}</span>
        {right && <span className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>{right}</span>}
      </div>
      <div
        onPointerDown={(e) => e.target === e.currentTarget && tools.box(e, empty)}
        onDoubleClick={(e) => e.target === e.currentTarget && onDoubleClick?.(e)}
        onContextMenu={(e) => {
          e.preventDefault();
          if (e.target === e.currentTarget) onContextMenu?.(e);
        }}
        className={`relative min-w-0 flex-1 overflow-hidden ${tone}`}
      >
        {children}
      </div>
    </div>
  );
}

/** Tombol kecil di kolom nama. */
export const RowBtn = ({ children, title, onClick }: { children: ReactNode; title: string; onClick: (e: ReactMouse<HTMLButtonElement>) => void }) => (
  <button
    type="button"
    title={title}
    onPointerDown={(e) => e.stopPropagation()}
    onClick={onClick}
    className="h-[17px] cursor-pointer whitespace-nowrap rounded-[3px] bg-[#545454] px-1.5 text-[10px] text-[#E6E6E6] hover:bg-[#4772B3] hover:text-white"
  >
    {children}
  </button>
);

export const Twist = ({ open, onClick }: { open: boolean; onClick: () => void }) => (
  <button
    type="button"
    aria-label={open ? 'Tutup' : 'Buka'}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    className="w-3 shrink-0 cursor-pointer text-[9px] text-[#9A9A9A] hover:text-white"
  >
    {open ? '▾' : '▸'}
  </button>
);

/** ◆ diam-lompat = kotak, linear = belah ketupat, berkurva = bulat. `ring` = penahan otomatis. */
export type KeyShape = 'diamond' | 'round' | 'square' | 'ring';
export const shapeOf = (c: CurveSpec | null | undefined): KeyShape => (c?.preset === 'hold' ? 'square' : c?.preset === 'linear' ? 'diamond' : 'round');

export function KeyDot({ f, token, shape = 'diamond', on, partial, size = 11, title, onPointerDown, onContextMenu }: {
  f: number;
  /** Identitas untuk kotak pilih (JSON). */
  token: string;
  shape?: KeyShape;
  on?: boolean;
  /** Sebagian isi ringkasan terpilih. */
  partial?: boolean;
  size?: number;
  title?: string;
  onPointerDown: (e: ReactPointer) => void;
  onContextMenu?: (e: ReactMouse) => void;
}) {
  const { session } = useTools();
  if (!session.timeline.view.sees(f)) return null;
  const fill = on ? '#FFAF29' : partial ? '#E5C07B' : '#D4D4D4';
  return (
    <button
      type="button"
      data-key={token}
      title={title}
      style={place(session, f)}
      onPointerDown={onPointerDown}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu?.(e);
      }}
      // Area pegangnya lebih besar dari gambarnya.
      className="absolute top-1/2 z-20 -ml-[8px] flex h-[18px] w-[16px] -translate-y-1/2 cursor-grab items-center justify-center active:cursor-grabbing"
    >
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
        {shape === 'ring' ? <circle cx="6" cy="6" r="3.4" fill="none" stroke={on ? '#FFAF29' : '#9A9A9A'} strokeWidth="1.4" />
          : shape === 'square' ? <rect x="2.2" y="2.2" width="7.6" height="7.6" fill={fill} stroke="#121212" strokeWidth="1.3" />
          : shape === 'round' ? <circle cx="6" cy="6" r="4.3" fill={fill} stroke="#121212" strokeWidth="1.3" />
          : <path d="M6 1L11 6L6 11L1 6Z" fill={fill} stroke="#121212" strokeWidth="1.3" />}
      </svg>
    </button>
  );
}

/** Pita di antara dua key: klik untuk mengganti kurvanya. */
export function Span({ f0, f1, label, on, held, onClick, onContextMenu }: {
  f0: number;
  f1: number;
  label: string;
  on?: boolean;
  held?: boolean;
  onClick: (e: ReactMouse) => void;
  onContextMenu?: (e: ReactMouse) => void;
}) {
  const { session, width, box } = useTools(), { view } = session.timeline;
  if (f1 <= f0 || !view.sees(f0, f1)) return null;
  const px = ((f1 - f0) / view.span) * width;
  return (
    <div
      style={place(session, f0, f1)}
      title={`Kurva: ${label}. Klik untuk mengganti`}
      onPointerDown={(e) => box(e, () => onClick(e))}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu?.(e);
      }}
      className={`absolute inset-y-[4px] flex cursor-pointer items-center justify-center overflow-hidden rounded-[2px] ${
        on ? 'border-y border-[#FFAF29]/60 bg-[#FFAF29]/20' : held ? 'bg-[#3F3F3F]/75' : 'bg-white/[0.06] hover:bg-white/[0.13]'
      }`}
    >
      {px > 62 && <span className="pointer-events-none truncate px-2 text-[9.5px] text-[#A8A8A8]">{label}</span>}
    </div>
  );
}

/** Klip yang bertumpuk turun ke baris berikutnya. Selalu ada paling sedikit satu baris. */
function lanesOf<T extends Extent>(clips: readonly T[]): T[][] {
  const lanes: T[][] = [];
  for (const c of [...clips].sort((a, b) => a.f0 - b.f0)) (lanes.find((l) => l[l.length - 1].f1 <= c.f0) ?? lanes[lanes.push([]) - 1]).push(c);
  return lanes.length ? lanes : [[]];
}
/** Baris klip, dan `hold` untuk `Bar`: selama satu klip diseret barisnya tetap, jadi tidak ada yang melompat naik turun. */
export function useLanes<T extends Extent & { id: string }>(clips: readonly T[]): { lanes: T[][]; hold: (on: boolean) => void } {
  const [held, setHeld] = useState<string[][] | null>(null);
  const lanes = held ? held.map((ids) => ids.flatMap((id) => clips.find((c) => c.id === id) ?? [])) : lanesOf(clips);
  return { lanes, hold: (on) => setHeld(on ? lanes.map((lane) => lane.map((c) => c.id)) : null) };
}

/** Rentang frame sebuah klip. */
export interface Extent {
  f0: number;
  f1: number;
}

/** Balok yang bisa digeser dan ditarik kedua ujungnya: grafis, klip filter, suara, slow-mo. Rentang barunya selalu dihitung
 *  dari angka saat dipegang, jadi klipnya tepat mengikuti kursor. */
export function Bar({ f0, f1, min = 1, max, on, className, title, onMove, onDrop, hold, onClick, onDouble, onMenu, children, minPx = 14, style }: Extent & {
  /** Panjang terpendek, dan frame terakhir yang boleh dicapai (kosong = bebas). */
  min?: number;
  max?: number;
  on?: boolean;
  className: string;
  title: string;
  /** Dipanggil setiap gerakan dengan rentang barunya. `edge` = bagian yang dipegang. */
  onMove: (next: Extent, edge: 'move' | 'start' | 'end') => void;
  /** Dilepas sesudah digeser. */
  onDrop?: (next: Extent) => void;
  /** Dari `useLanes`. */
  hold?: (on: boolean) => void;
  onClick?: () => void;
  onDouble?: () => void;
  onMenu?: (e: ReactMouse) => void;
  children?: ReactNode;
  minPx?: number;
  style?: CSSProperties;
}) {
  const tools = useTools(), { session } = tools, [mine, setMine] = useState(false);
  if (!mine && !session.timeline.view.sees(f0, f1)) return null;
  const grab = (edge: 'move' | 'start' | 'end') => (e: ReactPointer) => {
    e.stopPropagation();
    onClick?.();
    const top = Math.max(f1, max ?? Infinity), len = f1 - f0;
    let next: Extent = { f0, f1 };
    tools.drag(e, {
      anchor: edge === 'end' ? f1 : f0,
      skip: [f0, f1],
      cursor: edge === 'move' ? 'grabbing' : 'ew-resize',
      start: () => { setMine(true); hold?.(true); },
      move: (df) => {
        if (edge === 'end') next = { f0, f1: Math.max(f0 + min, Math.min(top, f1 + df)) };
        else {
          const at = Math.max(0, Math.min(edge === 'start' ? f1 - min : top - len, f0 + df));
          next = { f0: at, f1: edge === 'start' ? f1 : at + len };
        }
        onMove(next, edge);
      },
      end: () => { setMine(false); hold?.(false); onDrop?.(next); },
    });
  };
  return (
    <div
      title={title}
      style={{ ...place(session, f0, f1), minWidth: minPx, ...style }}
      onPointerDown={grab('move')}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onDouble?.();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick?.();
        onMenu?.(e);
      }}
      className={`absolute inset-y-[2px] ${mine ? 'z-20' : 'z-10'} flex cursor-grab items-center overflow-hidden rounded-[3px] border text-[10px] ${on ? '!border-[#FFAF29]' : ''} ${className}`}
    >
      {children}
      <span onPointerDown={grab('start')} className="absolute inset-y-0 left-0 z-10 w-[6px] cursor-ew-resize hover:bg-white/35" />
      <span onPointerDown={grab('end')} className="absolute inset-y-0 right-0 z-10 w-[6px] cursor-ew-resize hover:bg-white/35" />
    </div>
  );
}
