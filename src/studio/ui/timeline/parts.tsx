/** Bagian bersama semua editor timeline: pemetaan waktu ke layar, magnet, menyeret, kotak pilih, baris, dan titik key. */
import { createContext, useContext, useState, type CSSProperties, type MouseEvent as ReactMouse, type PointerEvent as ReactPointer, type ReactNode } from 'react';
import { cutEndFrame, allCamKeyLists, type CurveSpec } from '../../rigmoFormat';
import { takeLast } from '../../cameraTake';
import type { RigmoSession } from '../../rigmoSession';
import type { RigmoStage } from '../../rigmoStage';
import { framesOfTrack } from '../../anim/animRig';
import { IconPlus } from '../BlenderIcons';
import type { MenuList } from '../Popup';
import type { InspectorTab } from '../RightInspector';

export const LABEL_W = 232;

let ctrl = false;
for (const [type, on] of [['keydown', true], ['keyup', false]] as const) window.addEventListener(type, (e) => { if (e.key === 'Control') ctrl = on; }, true);
window.addEventListener('blur', () => (ctrl = false));
/** Cubitan di touchpad sampai sebagai Ctrl+scroll, padahal Ctrl tidak ditekan. */
export const isPinch = (e: WheelEvent) => e.ctrlKey && !ctrl;

/** Warna tiap jenis klip. Cukup jenuh supaya hidup, cukup gelap supaya teks putihnya terbaca. */
export const TRACK = {
  shot: '#2B74D0',
  speed: '#C46A12',
  graphics: '#7A57E0',
  full: '#B03FC6',
  sound: '#1E9457',
  mix: '#12878A',
  filter: '#C8447A',
  dialog: '#B4532F',
  take: '#C23B34',
  flight: '#0E8BB0',
  key: '#8593A8',
} as const;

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
  for (const t of session.selectedCamera.takes ?? []) out.add(t.f0).add(takeLast(t));
  for (const k of p.aiStage.keys) if (k.kind !== 'move' && k.kind !== 'pose' && k.kind !== 'horseMove') out.add(k.frame);
  for (const fx of p.aiStage.fx ?? []) out.add(fx.f0);
  for (const { track } of session.sounds) out.add(track.f0).add(track.f1);
  for (const w of session.timeWarps) out.add(w.f0).add(w.f1);
  if (session.animSel) for (const f of framesOfTrack(session.animTrack(session.animSel.actorId))) out.add(f);
  for (const ks of Object.values(session.look.data.keys ?? {})) for (const k of ks ?? []) out.add(k.f);
  for (const c of [...(session.look.data.clips ?? []), ...session.motionClips]) out.add(c.f0).add(c.f1);
  return [...out];
}

/** Satu baris: nama di kiri, isi di area waktu kanan. Trek klip punya `tint`, warna jenisnya di tepi kiri. */
export function Row({ label, icon, note, right, depth = 0, h = 22, on, tint, tone, bare, title, onLabel, onLabelDouble, children, onDoubleClick, onContextMenu, empty }: {
  label: ReactNode;
  icon?: ReactNode;
  /** Keterangan redup di belakang nama. */
  note?: ReactNode;
  right?: ReactNode;
  depth?: 0 | 1 | 2;
  h?: number;
  on?: boolean;
  tint?: string;
  tone?: string;
  /** Tempat kosong sesudah baris terakhir. */
  bare?: boolean;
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
    <div className={`flex shrink-0 ${bare ? '' : 'border-b border-[#111]'}`} style={{ height: h }}>
      <div
        title={title}
        onClick={onLabel}
        onDoubleClick={onLabelDouble}
        style={{ width: LABEL_W, paddingLeft: 12 + depth * 13 }}
        className={`relative flex shrink-0 items-center justify-between gap-1.5 border-r border-[#101010] pr-[6px] text-[11px] ${onLabel ? 'cursor-pointer' : ''} ${
          on ? 'bg-[#33435C] text-white' : bare ? 'bg-[#212121]' : depth ? 'bg-[#212121] text-[#B4B4B4]' : 'bg-[#262626] text-[#DEDEDE]'
        } ${onLabel && !on ? 'hover:bg-[#2E2E2E]' : ''}`}
      >
        {tint && <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: tint }} />}
        <span className="flex min-w-0 items-center gap-[7px]">
          {icon && <span className="shrink-0 text-[#9A9A9A]">{icon}</span>}
          {label}
          {note !== undefined && note !== '' && <span className="shrink-0 text-[10px] tabular-nums text-[#7C7C7C]">{note}</span>}
        </span>
        {right && <span className="flex shrink-0 items-center gap-[2px]" onClick={(e) => e.stopPropagation()}>{right}</span>}
      </div>
      <div
        data-blank="1"
        onPointerDown={(e) => e.target === e.currentTarget && tools.box(e, empty)}
        onDoubleClick={(e) => e.target === e.currentTarget && onDoubleClick?.(e)}
        onContextMenu={(e) => {
          e.preventDefault();
          if (e.target === e.currentTarget) onContextMenu?.(e);
        }}
        className={`relative min-w-0 flex-1 overflow-hidden ${tone ?? (bare ? 'bg-[#191919]' : depth ? 'bg-[#1B1B1B]' : 'bg-[#1E1E1E]')}`}
      >
        {children}
      </div>
    </div>
  );
}

/** Tombol di kolom nama. Tanpa isi = ikon tambah, `label` dibacakan dan muncul saat ditunjuk. */
export const RowBtn = ({ children, label, title, onClick }: { children?: ReactNode; label?: string; title: string; onClick: (e: ReactMouse<HTMLButtonElement>) => void }) => (
  <button
    type="button"
    aria-label={label}
    title={title}
    onPointerDown={(e) => e.stopPropagation()}
    onClick={onClick}
    className={`flex h-[18px] cursor-pointer items-center justify-center whitespace-nowrap rounded-[3px] text-[10.5px] text-[#ABABAB] hover:bg-white/10 hover:text-white ${children ? 'px-[6px]' : 'w-[18px]'}`}
  >
    {children ?? <IconPlus width={12} height={12} />}
  </button>
);

export const Twist = ({ open, onClick }: { open: boolean; onClick: () => void }) => (
  <button
    type="button"
    aria-label={open ? 'Collapse' : 'Expand'}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    className="-ml-[4px] flex h-[16px] w-[12px] shrink-0 cursor-pointer items-center justify-center text-[#8E8E8E] hover:text-white"
  >
    <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true" style={{ transform: open ? 'rotate(90deg)' : undefined }}><path d="M2.4 1.2L5.6 4L2.4 6.8Z" fill="currentColor" /></svg>
  </button>
);

/** Belah ketupat di ujung nama kanal: pasang atau cabut key di playhead. */
export const KeyToggle = ({ on, onClick }: { on: boolean; onClick: () => void }) => (
  <button type="button" title={on ? 'Remove the key at the playhead' : 'Insert a key at the playhead'} onClick={onClick} className={`flex h-[18px] w-[18px] cursor-pointer items-center justify-center rounded-[3px] hover:bg-white/10 ${on ? 'text-[#FFD23F]' : 'text-[#7A7A7A] hover:text-[#FFD23F]'}`}>
    <svg width="9" height="12" viewBox="0 0 9 12" aria-hidden="true"><path d="M4.5 0.8L7.7 6L4.5 11.2L1.3 6Z" fill="currentColor" fillOpacity={on ? 1 : 0.13} stroke="currentColor" strokeWidth="0.8" strokeLinejoin="round" /></svg>
  </button>
);

/** Warna key di Dope Sheet. */
export const KEY = '#FFD23F';
/** Bentuk semua key: belah ketupat lonjong ke atas, garis 0,7 piksel, isinya hampir tembus pandang. Yang dipilih terisi
 *  penuh. `r` = setengah tingginya. Dipakai Dope Sheet dan Graph Editor. */
export const Diamond = ({ x, y, r, on, some, dim, color = KEY }: {
  x: number;
  y: number;
  r: number;
  on?: boolean;
  /** Ringkasan yang hanya sebagian isinya terpilih. */
  some?: boolean;
  /** Penahan otomatis: kecil dan redup. */
  dim?: boolean;
  color?: string;
}) => {
  const h = dim ? r * 0.7 : r, w = h * 0.62, tone = on ? KEY : color;
  return <path d={`M${x} ${y - h}L${x + w} ${y}L${x} ${y + h}L${x - w} ${y}Z`} fill={tone} fillOpacity={on ? 1 : some ? 0.55 : 0.13} stroke={tone} strokeWidth={0.7} strokeOpacity={dim ? 0.6 : 1} strokeLinejoin="round" />;
};

export function KeyDot({ f, token, pin, on, partial, title, onPointerDown, onContextMenu }: {
  f: number;
  /** Identitas untuk kotak pilih (JSON). */
  token: string;
  pin?: boolean;
  on?: boolean;
  /** Sebagian isi ringkasan terpilih. */
  partial?: boolean;
  title?: string;
  onPointerDown: (e: ReactPointer) => void;
  onContextMenu?: (e: ReactMouse) => void;
}) {
  const { session } = useTools();
  if (!session.timeline.view.sees(f)) return null;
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
      className="group/key absolute top-1/2 z-20 -ml-[8px] flex h-[18px] w-[16px] -translate-y-1/2 cursor-grab items-center justify-center active:cursor-grabbing"
    >
      <svg width={12} height={14} viewBox="0 0 12 14" aria-hidden="true" className="group-hover/key:scale-110"><Diamond x={6} y={7} r={5.8} on={on} some={partial} dim={pin} /></svg>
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
      title={`Curve: ${label}. Click to change`}
      onPointerDown={(e) => box(e, () => onClick(e))}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu?.(e);
      }}
      className={`absolute inset-y-[5px] flex cursor-pointer items-center justify-center overflow-hidden ${
        on ? 'bg-[#FFAF29]/25' : held ? 'bg-white/[0.13]' : 'bg-white/[0.055] hover:bg-white/[0.14]'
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
export function Bar({ f0, f1, min = 1, max, on, tint, title, onMove, onDrop, hold, onClick, onDouble, onMenu, children, minPx = 14 }: Extent & {
  /** Panjang terpendek, dan frame terakhir yang boleh dicapai (kosong = bebas). */
  min?: number;
  max?: number;
  on?: boolean;
  /** Warna dari TRACK. */
  tint: string;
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
      data-clip="1"
      style={{ ...place(session, f0, f1), minWidth: minPx, background: tint }}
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
      className={`${CLIP} ${mine ? 'z-20 cursor-grabbing' : 'z-10 cursor-grab'} ${on ? CLIP_ON : 'hover:brightness-110'}`}
    >
      {children}
      <Trim side="left" onPointerDown={grab('start')} />
      <Trim side="right" onPointerDown={grab('end')} />
    </div>
  );
}

/** Rupa semua klip: padat, sudut halus, garis terang tipis di atas. Yang dipilih bergaris oranye. */
export const CLIP = 'group/clip absolute inset-y-[2px] flex items-center overflow-hidden rounded-[4px] text-[10.5px] text-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.13),inset_0_0_0_1px_rgba(0,0,0,0.28)]';
export const CLIP_ON = '!shadow-[inset_0_0_0_1.5px_#FFAF29] brightness-110';
/** Pegangan di ujung klip, terlihat saat klipnya ditunjuk. */
export const Trim = ({ side, onPointerDown }: { side: 'left' | 'right'; onPointerDown: (e: ReactPointer) => void }) => (
  <span onPointerDown={onPointerDown} className={`absolute inset-y-0 z-10 flex w-[7px] cursor-ew-resize items-center justify-center hover:bg-white/25 ${side === 'left' ? 'left-0' : 'right-0'}`}>
    <span className="h-[9px] w-[2px] rounded-full bg-white/70 opacity-0 group-hover/clip:opacity-100" />
  </span>
);

/** Peralihan masuk dan keluar sebuah klip: sudutnya digelapkan, seperti fade di editor video. Nilainya bagian dari panjang klip. */
export const Fade = ({ a, b }: { a: number; b: number }) => (a > 0 || b > 0) && (
  <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
    <path d={`M0 0H${Math.min(1, a) * 100}L0 10Z M100 0V10L${100 - Math.min(1, b) * 100} 0Z`} fill="#000" opacity={0.36} />
  </svg>
);
