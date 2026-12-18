/**
 * BlenderWidgets.tsx — Widget Presisi Blender 4.2 (`#303030` / `#3D3D3D` / `#545454` + Axis Indicator X/Y/Z).
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

export function KeyDiamondBtn({
  active,
  onClick,
  title = 'Animate Property (Insert / Remove Keyframe)',
}: {
  active: boolean;
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title={title}
      aria-label={title}
      className={`flex h-[20px] w-[18px] shrink-0 cursor-pointer items-center justify-center rounded-[2px] ${
        active
          ? 'text-[#FFAF29] hover:bg-[#484848]'
          : 'text-[#8C8C8C] hover:bg-[#484848] hover:text-[#E6E6E6]'
      }`}
    >
      {active ? (
        <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M5 0.8L9.2 5L5 9.2L0.8 5Z" fill="currentColor" />
        </svg>
      ) : (
        <span className="h-[5px] w-[5px] rounded-full bg-current" />
      )}
    </button>
  );
}

export const AXIS_COLOR = { x: '#E5484D', y: '#7FBF3F', z: '#3D8BEF' } as const;
export const ACCENT = '#4C8DF6';

/**
 * Slider angka standar Rigmo — dipakai di SEMUA panel.
 * Tata letak satu baris: [label] [track + isi + tombol geser] [kotak nilai] [◆ key].
 *  - Seret track/tombol = ubah nilai (bounded / punya `range`: posisi mutlak; tanpa batas: geser relatif, tombol kembali ke tengah).
 *  - Seret kotak nilai = ubah halus relatif; klik kotak nilai = ketik angka.
 *  - Shift = halus, klik ganda track = nilai bawaan (`resetTo`, default 0 bila rentang melewati 0).
 */
export function BlenderScrub({
  label,
  value,
  min,
  max,
  step = 0.1,
  digits = 2,
  unit = '',
  disabled = false,
  axis,
  keyed,
  onToggleKey,
  onDragStart,
  onDragEnd,
  onChange,
  unbounded = false,
  perPx,
  range,
  resetTo,
  labelWidth,
  stacked = false,
}: {
  /** Nilai tanpa batas (posisi dunia dsb.): track jadi "jog" relatif, kepekaan `perPx` per piksel (Shift ×0.1, Ctrl ×10). */
  unbounded?: boolean;
  perPx?: number;
  /** Rentang tampilan ±range untuk nilai tanpa batas — track jadi posisi mutlak di −range…+range (angka tetap bisa diketik di luar). */
  range?: number;
  resetTo?: number;
  labelWidth?: number;
  /** Dua baris: [label … nilai ◆] lalu track selebar panel (untuk panel sempit / label panjang). */
  stacked?: boolean;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  digits?: number;
  unit?: string;
  disabled?: boolean;
  /** Tidak dipakai lagi (dipertahankan agar pemanggil lama tetap kompatibel). */
  join?: 'single' | 'top' | 'mid' | 'bot';
  axis?: 'x' | 'y' | 'z';
  keyed?: boolean;
  onToggleKey?: () => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onChange: (next: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [jog, setJog] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const valDrag = useRef<{ startX: number; startVal: number; moved: boolean; acc: number; locked: boolean } | null>(null);
  const trackDrag = useRef<{ x: number; v: number; startX: number; startVal: number } | null>(null);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const lo = range != null ? -range : min;
  const hi = range != null ? range : max;
  const absolute = !unbounded || range != null;
  const bipolar = lo < 0 && hi > 0;
  const color = axis ? AXIS_COLOR[axis] : ACCENT;
  const span = Math.max(1e-6, hi - lo);
  const clampedV = Math.max(lo, Math.min(hi, value));
  const over = value < lo - 1e-9 || value > hi + 1e-9;
  const pct = absolute ? ((clampedV - lo) / span) * 100 : 50 + jog * 50;
  const zeroPct = bipolar ? ((0 - lo) / span) * 100 : 0;
  const fillL = absolute ? Math.min(pct, zeroPct) : Math.min(50, pct);
  const fillW = absolute ? Math.abs(pct - zeroPct) : Math.abs(pct - 50);

  const snap = (v: number, fine: boolean) => {
    const effStep = fine ? step * 0.1 : step;
    const c = unbounded ? v : Math.min(max, Math.max(min, v));
    return +(Math.round(c / effStep) * effStep).toFixed(Math.max(digits + (fine ? 1 : 0), 3));
  };
  const sensRel = (shift: boolean, ctrl: boolean) =>
    (unbounded ? perPx ?? 0.01 : (max - min) / 220) * (shift ? 0.1 : ctrl ? 10 : 1);

  const commitDraft = () => {
    setEditing(false);
    const num = Number.parseFloat(draft.replace(',', '.'));
    if (Number.isFinite(num)) {
      onDragStart?.();
      onChange(unbounded ? num : Math.min(max, Math.max(min, num)));
      onDragEnd?.();
    }
  };

  const trackValueAt = (clientX: number, fine: boolean) => {
    const el = trackRef.current;
    const td = trackDrag.current;
    if (!el || !td) return value;
    const r = el.getBoundingClientRect();
    if (!absolute) {
      // jog: geser relatif dari titik mulai, tombol mengikuti lalu kembali ke tengah
      const dx = clientX - td.startX;
      setJog(Math.max(-1, Math.min(1, dx / (r.width / 2))));
      return td.startVal + dx * sensRel(fine, false) * 2;
    }
    if (fine) {
      const v = td.v + ((clientX - td.x) / r.width) * span * 0.1;
      td.x = clientX;
      td.v = v;
      return v;
    }
    const v = lo + ((clientX - r.left) / r.width) * span;
    td.x = clientX;
    td.v = v;
    return v;
  };

  const lblW = labelWidth ?? (label.length <= 2 ? 16 : undefined);

  const labelEl = (
    <>
      {label && (
        <span
          title={label}
          style={lblW ? { width: lblW } : undefined}
          className={`shrink-0 truncate text-[11px] ${lblW ? '' : 'w-[38%] max-w-[132px]'} ${label.length <= 2 && axis ? 'font-semibold' : 'text-[#C8C8C8]'}`}
        >
          <span style={label.length <= 2 && axis ? { color } : undefined}>{label}</span>
        </span>
      )}

    </>
  );
  const trackEl = (
    <>
      {/* Track */}
      <div
        ref={trackRef}
        title="Seret untuk mengubah · Shift = halus · klik ganda = reset"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          onDragStart?.();
          trackDrag.current = { x: e.clientX, v: clampedV, startX: e.clientX, startVal: value };
          if (absolute && !e.shiftKey) onChange(snap(trackValueAt(e.clientX, false), false));
        }}
        onPointerMove={(e) => {
          if (!trackDrag.current) return;
          onChange(snap(trackValueAt(e.clientX, e.shiftKey), e.shiftKey));
        }}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
          trackDrag.current = null;
          setJog(0);
          onDragEnd?.();
        }}
        onPointerCancel={() => {
          trackDrag.current = null;
          setJog(0);
        }}
        onDoubleClick={() => {
          onDragStart?.();
          onChange(resetTo ?? (bipolar || unbounded ? 0 : min));
          onDragEnd?.();
        }}
        className="group relative h-full min-w-[48px] flex-1 cursor-pointer touch-none"
      >
        <div className="absolute inset-x-0 top-1/2 h-[4px] -translate-y-1/2 rounded-full bg-[#1B1B1B]" />
        {(bipolar || !absolute) && (
          <div className="absolute top-1/2 h-[10px] w-px -translate-y-1/2 bg-[#5C5C5C]" style={{ left: `${absolute ? zeroPct : 50}%` }} />
        )}
        <div
          className="absolute top-1/2 h-[4px] -translate-y-1/2 rounded-full"
          style={{ left: `${fillL}%`, width: `${fillW}%`, background: color }}
        />
        <div
          className="absolute top-1/2 h-[12px] w-[12px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#1B1B1B] transition-transform group-hover:scale-110"
          style={{ left: `${pct}%`, background: over ? '#E5A43C' : '#EDEDED' }}
        />
      </div>

    </>
  );
  const valueEl = (
    <>
      {/* Kotak nilai: seret = ubah relatif, klik = ketik */}
      {editing ? (
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') commitDraft();
            else if (e.key === 'Escape') setEditing(false);
          }}
          className="h-[20px] w-[72px] shrink-0 rounded-[3px] bg-[#151515] px-1.5 text-right font-mono text-[11px] text-white outline-none ring-1 ring-[#4C8DF6]"
        />
      ) : (
        <div
          title="Seret = ubah · klik = ketik angka"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            valDrag.current = { startX: e.clientX, startVal: value, moved: false, acc: 0, locked: false };
          }}
          onPointerMove={(e) => {
            const st = valDrag.current;
            if (!st) return;
            const lockedNow = st.locked && document.pointerLockElement === e.currentTarget;
            if (lockedNow) st.acc += e.movementX;
            else st.acc = e.clientX - st.startX;
            if (!st.moved && Math.abs(st.acc) > 3) {
              st.moved = true;
              onDragStart?.();
              st.locked = true;
              try {
                const req = (e.currentTarget as HTMLElement).requestPointerLock?.() as unknown as Promise<void> | undefined;
                req?.catch?.(() => undefined);
              } catch {
                /* abaikan */
              }
            }
            if (st.moved) onChange(snap(st.startVal + st.acc * sensRel(e.shiftKey, e.ctrlKey), e.shiftKey));
          }}
          onPointerUp={(e) => {
            const st = valDrag.current;
            valDrag.current = null;
            if (st?.locked && document.pointerLockElement) document.exitPointerLock();
            if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
            if (st && !st.moved) {
              setDraft(value.toFixed(digits));
              setEditing(true);
            } else if (st?.moved) onDragEnd?.();
          }}
          className={`flex h-[20px] min-w-[64px] shrink-0 cursor-ew-resize whitespace-nowrap items-center justify-end rounded-[3px] px-1.5 font-mono text-[11px] tabular-nums ${
            keyed ? 'bg-[#4D4330] text-[#FFE2A8]' : 'bg-[#232323] text-[#EDEDED] hover:bg-[#2B2B2B]'
          }`}
        >
          {value.toFixed(digits)}
          <span className="text-[#9A9A9A]">{unit.trim() ? unit : ''}</span>
        </div>
      )}

    </>
  );
  const keyEl = (
    <>
      {onToggleKey && <KeyDiamondBtn active={!!keyed} onClick={onToggleKey} />}
    </>
  );

  if (stacked) {
    return (
      <div className={`py-0.5 ${disabled ? 'pointer-events-none opacity-40' : ''}`}>
        <div className="flex h-[22px] items-center gap-2">
          <span title={label} className="min-w-0 flex-1 truncate text-[11px] text-[#C8C8C8]">
            {axis && <span className="mr-1.5 inline-block h-[7px] w-[7px] rounded-full align-middle" style={{ background: color }} />}
            {label}
          </span>
          {valueEl}
          {keyEl}
        </div>
        <div className="flex h-[18px] items-center pr-[26px]">{trackEl}</div>
      </div>
    );
  }

  return (
    <div className={`flex h-[24px] items-center gap-2 ${disabled ? 'pointer-events-none opacity-40' : ''}`}>
      {labelEl}
      {trackEl}
      {valueEl}
      {keyEl}
    </div>
  );
}

export function BlenderPropRow({
  label,
  alignTop = false,
  rightKey,
  children,
}: {
  label: string;
  alignTop?: boolean;
  rightKey?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={`flex gap-2 ${alignTop ? 'items-start' : 'items-center'}`}>
      <div
        className={`w-[86px] shrink-0 truncate text-right text-[11.5px] text-[#BDBDBD] ${
          alignTop ? 'pt-1' : ''
        }`}
      >
        {label}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
      {rightKey ? <div className={alignTop ? 'pt-0.5' : ''}>{rightKey}</div> : null}
    </div>
  );
}

export function BlenderCheck({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  hint?: string;
}) {
  return (
    <div
      title={hint}
      onClick={() => onChange(!checked)}
      className="flex h-[22px] cursor-pointer select-none items-center gap-2 text-[11.5px] text-[#E0E0E0] hover:text-white"
    >
      <span
        role="checkbox"
        aria-checked={checked}
        className={`flex h-[14px] w-[14px] shrink-0 items-center justify-center rounded-[2px] border transition-colors ${
          checked
            ? 'border-[#4772B3] bg-[#4772B3] text-white'
            : 'border-[#3D3D3D] bg-[#545454] text-transparent'
        }`}
      >
        <svg width="9" height="9" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <path d="M2.2 6.2L4.8 8.8L9.8 3.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="truncate">{label}</span>
    </div>
  );
}

export function BlenderSection({
  title,
  defaultOpen = true,
  rightSlot,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  rightSlot?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="mx-1.5 my-1.5 overflow-hidden rounded-[4px] bg-[#3D3D3D] border border-[#292929]">
      <div
        onClick={() => setOpen((v) => !v)}
        className="flex h-[25px] cursor-pointer select-none items-center justify-between px-2.5 text-[11.5px] font-medium text-[#EAEAEA] hover:bg-[#454545]"
      >
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3 text-[9px] text-[#B8B8B8]">{open ? '▾' : '▸'}</span>
          <span>{title}</span>
        </div>
        {rightSlot && (
          <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-1">
            {rightSlot}
          </div>
        )}
      </div>
      {open && <div className="space-y-1.5 px-2.5 pb-2.5 pt-1">{children}</div>}
    </div>
  );
}

/** Bar tab berlabel (garis bawah aksen) — dipakai untuk memisahkan kategori di panel. */
export function TabBar<T extends string>({
  tabs,
  value,
  onChange,
  dense = false,
}: {
  tabs: { id: T; label: string; badge?: number | string; dot?: boolean }[];
  value: T;
  onChange: (id: T) => void;
  dense?: boolean;
}) {
  return (
    <div role="tablist" className="flex shrink-0 items-stretch overflow-x-auto border-b border-[#1C1C1C] bg-[#282828]">
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.id)}
            className={`relative flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap ${dense ? 'h-[26px] px-2 text-[11px]' : 'h-[30px] px-2.5 text-[11.5px]'} ${
              on ? 'text-white' : 'text-[#9C9C9C] hover:text-[#E6E6E6]'
            }`}
          >
            {t.label}
            {t.dot && <span className="h-[5px] w-[5px] rotate-45 bg-[#FFAF29]" />}
            {t.badge != null && t.badge !== 0 && (
              <span className="rounded-[3px] bg-[#3A3A3A] px-1 font-mono text-[9.5px] text-[#BDBDBD]">{t.badge}</span>
            )}
            {on && <span className="absolute inset-x-1.5 bottom-0 h-[2px] rounded-t bg-[#4C8DF6]" />}
          </button>
        );
      })}
    </div>
  );
}

/** Kontrol segmen (pilihan setara, satu baris). */
export function Segmented<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { id: T; label: string; dot?: boolean; title?: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex rounded-[4px] bg-[#1F1F1F] p-[2px]">
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button
            key={it.id}
            type="button"
            title={it.title}
            onClick={() => onChange(it.id)}
            className={`flex h-[22px] flex-1 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-[3px] px-1.5 text-[11px] ${
              on ? 'bg-[#4A4A4A] text-white shadow' : 'text-[#A8A8A8] hover:text-white'
            }`}
          >
            {it.label}
            {it.dot && <span className="h-[5px] w-[5px] rotate-45 bg-[#FFAF29]" />}
          </button>
        );
      })}
    </div>
  );
}

/** Tombol standar: satu gaya untuk seluruh panel. */
export function Btn({
  children,
  onClick,
  title,
  variant = 'default',
  disabled,
  active,
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  title?: string;
  variant?: 'default' | 'primary' | 'danger' | 'ghost';
  disabled?: boolean;
  active?: boolean;
  className?: string;
}) {
  const v = active
    ? 'bg-[#4C8DF6] text-white'
    : variant === 'primary'
      ? 'bg-[#3B6FD0] text-white hover:bg-[#4C8DF6]'
      : variant === 'danger'
        ? 'bg-[#3A2626] text-[#F3B9B9] hover:bg-[#4E2C2C]'
        : variant === 'ghost'
          ? 'text-[#BDBDBD] hover:bg-[#3A3A3A] hover:text-white'
          : 'bg-[#3A3A3A] text-[#E6E6E6] hover:bg-[#474747]';
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-[24px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[4px] px-2 text-[11px] disabled:cursor-default disabled:opacity-40 ${v} ${className}`}
    >
      {children}
    </button>
  );
}
