/**
 * Semua yang melayang: menu, dropdown, dan panel kecil. Digambar langsung di bawah <body>, jadi tidak pernah terpotong
 * atau ketutupan panel lain. Klik di luar menutupnya, dan klik itu tetap sampai ke tombol yang diklik. Esc juga menutup.
 */
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { useEscape } from './escape';

/** Tempat munculnya: tombol pembukanya, atau satu titik di layar. */
export type Anchor = RefObject<HTMLElement | null> | { x: number; y: number };
type DataAttrs = Record<`data-${string}`, string | undefined>;

export const BL_MENU_CLS = 'rounded-[6px] bg-[#181818] p-[4px] text-[11px] text-[#E6E6E6] shadow-[0_8px_24px_rgba(0,0,0,0.6)] ring-1 ring-white/[0.06]';
/** Jarak terkecil ke tepi jendela. */
const PAD = 6;

/** Yang sedang terbuka, dari bawah ke atas. Popup yang dibuka dari dalam popup lain ada di atasnya. */
const layers: Array<{ box: HTMLElement; anchor: () => HTMLElement | null; close: () => void }> = [];
if (typeof window !== 'undefined')
  window.addEventListener(
    'pointerdown',
    (e) => {
      const t = e.target as Element;
      let keep = layers.length;
      while (keep && !layers[keep - 1].box.contains(t) && !layers[keep - 1].anchor()?.contains(t)) keep--;
      const gone = layers.slice(keep).reverse();
      if (!gone.length) return;
      gone.forEach((l) => l.close());
      // Area kosong: kliknya hanya menutup, tidak ikut memindah playhead atau memilih benda di viewport.
      if (e.button === 0 && t.matches('canvas, [data-blank]')) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true
  );

const stop = (e: SyntheticEvent) => e.stopPropagation();

export function Popup({ at, onClose, align = 'left', gap = 4, width, minWidth, className = `${BL_MENU_CLS} overflow-y-auto`, children, ...data }: {
  at: Anchor;
  onClose: () => void;
  align?: 'left' | 'right' | 'center';
  gap?: number;
  width?: number;
  /** Bawaan: selebar tombolnya. */
  minWidth?: number;
  className?: string;
  children: ReactNode;
} & DataAttrs) {
  const box = useRef<HTMLDivElement>(null), close = useRef(onClose), [style, setStyle] = useState<CSSProperties>({ left: 0, top: 0, visibility: 'hidden' });
  close.current = onClose;
  const [x, y] = 'current' in at ? [0, 0] : [at.x, at.y];
  useEscape(true, () => close.current());
  useLayoutEffect(() => {
    const el = box.current!, anchor = () => ('current' in at ? at.current : null), layer = { box: el, anchor, close: () => close.current() };
    layers.push(layer);
    const place = () => {
      const from = anchor();
      if ('current' in at && !from) return close.current();
      const r = from?.getBoundingClientRect() ?? new DOMRect(x, y, 0, 0), W = window.innerWidth, H = window.innerHeight;
      const w = el.offsetWidth, below = H - r.bottom - gap - PAD, above = r.top - gap - PAD, up = el.scrollHeight > below && above > below;
      const left = align === 'right' ? r.right - w : align === 'center' ? r.left + (r.width - w) / 2 : r.left;
      const next: CSSProperties = {
        left: Math.round(Math.max(PAD, Math.min(W - PAD - w, left))),
        maxHeight: Math.floor(Math.max(80, up ? above : below)),
        minWidth: minWidth ?? Math.round(r.width),
        ...(up ? { bottom: Math.round(H - r.top + gap) } : { top: Math.round(r.bottom + gap) }),
      };
      setStyle((s) => (JSON.stringify(s) === JSON.stringify(next) ? s : next));
    };
    place();
    const moved = (e: Event) => !el.contains(e.target as Node) && place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', moved, true);
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      ro.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', moved, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [x, y]);
  return createPortal(
    <div
      ref={box}
      data-popup="1"
      {...data}
      style={{ position: 'fixed', zIndex: 1000, width, WebkitAppRegion: 'no-drag', ...style } as CSSProperties}
      className={className}
      // Kejadian di dalam portal tetap naik ke induk React-nya. Yang di sini urusan popup saja.
      onPointerDown={stop}
      onClick={stop}
      onDoubleClick={stop}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {children}
    </div>,
    document.fullscreenElement ?? document.body
  );
}

/* ═══════════════════════ MENU ═══════════════════════ */

export interface MenuEntry {
  label: ReactNode;
  /** Pintasan atau keterangan di kanan. */
  meta?: string;
  title?: string;
  /** ✓ di kiri. */
  on?: boolean;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  data?: DataAttrs;
  run: () => void;
}
export type MenuList = Array<MenuEntry | { heading: ReactNode } | '-' | false | null | undefined>;

/** Judul bagian di menu (teks redup, tanpa interaksi). */
export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="flex h-[20px] items-center truncate px-[8px] text-[10.5px] text-[#8E8E8E]">{children}</div>;
}

export function MenuSep() {
  return <div className="mx-[4px] my-[3px] h-px bg-[#2E2E2E]" />;
}

export const Check = () => (
  <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M2.4 6.3L4.9 8.7L9.7 3.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const Chevron = () => (
  <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true" className="shrink-0 opacity-75">
    <path d="M1.2 2.6L4 5.4L6.8 2.6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Satu baris menu: ikon di kiri, pintasan redup di kanan. */
export function MenuItem({ icon, label, meta, active, danger, disabled, onClick, onDoubleClick, title, data }: {
  icon?: ReactNode;
  label: ReactNode;
  meta?: ReactNode;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
  title?: string;
  data?: DataAttrs;
}) {
  return (
    <button
      type="button"
      {...data}
      title={title}
      disabled={disabled}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      className={`group flex h-[22px] w-full cursor-pointer items-center gap-[6px] rounded-[3px] px-[8px] text-left text-[11px] disabled:cursor-default disabled:opacity-45 ${
        active ? 'bg-[#4772B3] text-white' : `${danger ? 'text-[#F09898]' : 'text-[#E6E6E6]'} enabled:hover:bg-[#4772B3] enabled:hover:text-white`
      }`}
    >
      <span className="flex w-[14px] shrink-0 items-center justify-center">{icon}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {meta != null && meta !== '' && (
        <span className={`shrink-0 pl-4 text-[10.5px] ${active ? 'text-[#DCE6F6]' : 'text-[#8E8E8E] group-enabled:group-hover:text-[#DCE6F6]'}`}>{meta}</span>
      )}
    </button>
  );
}

export function Menu({ title, items, onClose, width = 230, ...rest }: { at: Anchor; title?: ReactNode; items: MenuList; onClose: () => void; width?: number; align?: 'left' | 'right' | 'center'; gap?: number } & DataAttrs) {
  return (
    <Popup {...rest} onClose={onClose} width={width} minWidth={width}>
      {title && <MenuLabel>{title}</MenuLabel>}
      {items.map((it, i) => (it === '-' ? <MenuSep key={i} /> : !it ? null : 'heading' in it ? <MenuLabel key={i}>{it.heading}</MenuLabel> : (
        <MenuItem key={i} icon={it.on ? <Check /> : it.icon} label={it.label} meta={it.meta} title={it.title} danger={it.danger} disabled={it.disabled} data={it.data} onClick={() => { onClose(); it.run(); }} />
      )))}
    </Popup>
  );
}

/** Tombol yang membuka menu, atau isi sendiri lewat `children`. `look` = tampilannya. */
export function Dropdown({ label, prefix, items, children, title, width, align, look = 'field', data, menuData }: {
  label: ReactNode;
  /** Teks redup di depan, misalnya "Project". */
  prefix?: string;
  items?: () => MenuList;
  children?: (close: () => void) => ReactNode;
  title?: string;
  width?: number;
  align?: 'left' | 'right' | 'center';
  /** `field` = kotak gelap dengan panah, `bare` = teks saja. */
  look?: 'field' | 'bare';
  data?: DataAttrs;
  menuData?: DataAttrs;
}) {
  const [open, setOpen] = useState(false), button = useRef<HTMLButtonElement>(null), close = () => setOpen(false);
  return (
    <>
      <button
        ref={button}
        type="button"
        {...data}
        title={title}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex h-[20px] max-w-[clamp(96px,15vw,260px)] shrink-0 cursor-pointer items-center gap-[6px] whitespace-nowrap rounded-[4px] px-[8px] text-[11px] ${
          open ? 'bg-[#4772B3] text-white' : look === 'field' ? 'bg-[#2A2A2A] text-[#E6E6E6] hover:bg-[#363636]' : 'text-[#CFCFCF] hover:bg-[#363636] hover:text-white'
        }`}
      >
        {prefix && <span className={`max-[1240px]:hidden ${open ? 'text-[#DCE6F6]' : 'text-[#8E8E8E]'}`}>{prefix}</span>}
        <span className="min-w-0 truncate">{label}</span>
        {look === 'field' && <Chevron />}
      </button>
      {open && (children ? <Popup {...menuData} at={button} align={align} width={width} minWidth={width} onClose={close}>{children(close)}</Popup> : <Menu {...menuData} at={button} align={align} width={width} items={items!()} onClose={close} />)}
    </>
  );
}

/** Baris menu utama. Setelah satu terbuka, menunjuk nama lain langsung pindah ke menunya. */
export function MenuBar({ menus }: { menus: Array<{ id: string; label: string; width?: number; items: () => MenuList }> }) {
  const [open, setOpen] = useState<string | null>(null), buttons = useRef<Record<string, HTMLButtonElement | null>>({});
  const now = menus.find((m) => m.id === open);
  return (
    <nav aria-label="Menu" className="flex shrink-0 items-center">
      {menus.map((m) => (
        <button
          key={m.id}
          ref={(el) => void (buttons.current[m.id] = el)}
          type="button"
          data-menu={m.id}
          aria-haspopup="menu"
          aria-expanded={open === m.id}
          onClick={() => setOpen(open === m.id ? null : m.id)}
          onPointerEnter={() => open && setOpen(m.id)}
          className={`h-[21px] cursor-pointer rounded-[4px] px-[8px] text-[11.5px] ${open === m.id ? 'bg-[#4772B3] text-white' : 'text-[#CCCCCC] hover:bg-[#2E2E2E] hover:text-white'}`}
        >
          {m.label}
        </button>
      ))}
      {now && <Menu key={now.id} data-menu-open={now.id} at={{ get current() { return buttons.current[now.id]; } }} width={now.width} items={now.items()} onClose={() => setOpen(null)} />}
    </nav>
  );
}
