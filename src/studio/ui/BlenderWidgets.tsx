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

export function BlenderScrub({
  label,
  value,
  min,
  max,
  step = 0.1,
  digits = 2,
  unit = '',
  disabled = false,
  join = 'single',
  axis,
  keyed,
  onToggleKey,
  onDragStart,
  onChange,
  unbounded = false,
  perPx,
}: {
  /** Slider tanpa batas ala Blender: tanpa min/max, kepekaan tetap `perPx` per piksel (Shift ×0.1, Ctrl ×10), kursor dikunci saat drag. */
  unbounded?: boolean;
  perPx?: number;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  digits?: number;
  unit?: string;
  disabled?: boolean;
  join?: 'single' | 'top' | 'mid' | 'bot';
  axis?: 'x' | 'y' | 'z';
  keyed?: boolean;
  onToggleKey?: () => void;
  onDragStart?: () => void;
  onChange: (next: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dragState = useRef<{ startX: number; startVal: number; moved: boolean; acc: number; locked: boolean } | null>(null);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const clampSnap = (v: number, fine: boolean) => {
    const effStep = fine ? step * 0.1 : step;
    const clamped = unbounded ? v : Math.min(max, Math.max(min, v));
    const snapped = Math.round(clamped / effStep) * effStep;
    return +snapped.toFixed(Math.max(digits + (fine ? 1 : 0), 3));
  };

  const commitDraft = () => {
    setEditing(false);
    const num = Number.parseFloat(draft);
    if (Number.isFinite(num)) {
      onDragStart?.();
      onChange(unbounded ? num : Math.min(max, Math.max(min, num)));
    }
  };

  const pct = unbounded ? 0 : Math.max(0, Math.min(100, ((value - min) / Math.max(1e-6, max - min)) * 100));

  const radiusCls =
    join === 'top'
      ? 'rounded-t-[3px] border-b border-[#2B2B2B]'
      : join === 'mid'
        ? 'rounded-none border-b border-[#2B2B2B]'
        : join === 'bot'
          ? 'rounded-b-[3px]'
          : 'rounded-[3px]';

  const bgCls = keyed
    ? 'bg-[#5A5035] hover:bg-[#695D3E]'
    : 'bg-[#545454] hover:bg-[#656565]';

  const axisColor =
    axis === 'x' ? '#FF3352' : axis === 'y' ? '#8BDC00' : axis === 'z' ? '#2890FF' : undefined;

  return (
    <div className={`flex items-center gap-1 ${disabled ? 'opacity-40 pointer-events-none' : ''}`}>
      <div
        onPointerDown={(e) => {
          if (editing || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragState.current = { startX: e.clientX, startVal: value, moved: false, acc: 0, locked: false };
        }}
        onPointerMove={(e) => {
          const st = dragState.current;
          if (!st) return;
          // akumulasi gerak relatif → drag tak terbatas (kursor dikunci, tidak mentok tepi layar);
          // bila kunci kursor ditolak browser, pakai posisi kursor biasa
          const lockedNow = st.locked && document.pointerLockElement === e.currentTarget;
          if (lockedNow) st.acc += e.movementX;
          else st.acc = e.clientX - st.startX;
          const dx = st.acc;
          if (!st.moved && Math.abs(dx) > 3) {
            st.moved = true;
            onDragStart?.();
            if (unbounded) {
              st.acc = dx;
              st.locked = true;
              try {
                const req = (e.currentTarget as HTMLElement).requestPointerLock?.() as unknown as Promise<void> | undefined;
                req?.catch?.(() => undefined); // ditolak (mis. di dalam iframe) → tetap jalan pakai posisi kursor
              } catch {
                /* abaikan */
              }
            }
          }
          if (st.moved) {
            const sens = unbounded
              ? (perPx ?? 0.01) * (e.shiftKey ? 0.1 : e.ctrlKey ? 10 : 1)
              : ((max - min) / 220) * (e.shiftKey ? 0.1 : 1);
            onChange(clampSnap(st.startVal + dx * sens, e.shiftKey));
          }
        }}
        onPointerUp={(e) => {
          const st = dragState.current;
          dragState.current = null;
          if (st?.locked && document.pointerLockElement) document.exitPointerLock();
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          if (st && !st.moved) {
            setDraft(value.toFixed(digits));
            setEditing(true);
          }
        }}
        className={`relative flex h-[22px] flex-1 select-none items-center overflow-hidden px-2 text-[11.5px] cursor-ew-resize transition-colors ${radiusCls} ${bgCls}`}
      >
        {axisColor && (
          <span
            className="pointer-events-none absolute inset-y-0 left-0 w-[2.5px] z-20"
            style={{ backgroundColor: axisColor }}
          />
        )}

        {!editing && (
          <div
            className="pointer-events-none absolute inset-y-0 left-0 bg-[#4772B3]/70"
            style={{ width: `${pct}%` }}
          />
        )}

        {editing ? (
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitDraft();
              else if (e.key === 'Escape') setEditing(false);
            }}
            className="relative z-10 w-full bg-transparent pl-1 font-mono text-[11.5px] text-white outline-none"
          />
        ) : (
          <div className={`relative z-10 flex w-full items-center justify-between gap-2 ${axisColor ? 'pl-1' : ''}`}>
            <span className="truncate text-[#E6E6E6]">{label}</span>
            <span className="font-mono text-[11.5px] tabular-nums text-[#F5F5F5]">
              {value.toFixed(digits)}
              {unit}
            </span>
          </div>
        )}
      </div>

      {onToggleKey && <KeyDiamondBtn active={!!keyed} onClick={onToggleKey} />}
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
