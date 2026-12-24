/**
 * BlenderWidgets.tsx — Widget UI meniru Blender 4 (tema bawaan), diambil dari manual resmi Blender:
 *   interface/controls/buttons/{fields,buttons,menus}, window_system/tabs_panels, editors/timeline.
 * Warna = sampel piksel gambar manual: panel #3D3D3D, field #545454 (hover #656565), isian slider & pilihan
 * #4772B3, menu/popover #181818, teks #E6E6E6. Field 20 px, sudut 4 px, field yang digabung berjarak 1 px.
 *
 * Perilaku number field (manual "Number Fields"):
 *   • seret kiri/kanan = ubah nilai (kursor disembunyikan, lihat scrub.ts), Ctrl = lompat per langkah, Shift = presisi;
 *   • klik / Enter = ketik nilai (boleh ekspresi: 3*2, 10/5+4, pi, sqrt(2), satuan 50cm), Enter/klik luar = terap,
 *     Esc / klik kanan = batal, Tab / Shift-Tab = field berikut / sebelumnya;
 *   • segitiga ‹ › muncul saat hover (bukan slider): klik = satu langkah; Ctrl-Wheel = satu langkah;
 *   • Minus saat hover = negasi, Backspace saat hover = nilai bawaan, Ctrl-C / Ctrl-V = salin / tempel nilai.
 * Slider (punya batas) = bar isian di latar field.
 */
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { movementUnit, notch, nudge, perPixel, Scrub, type ScrubScale } from './scrub';
import { useEscape } from './escape';

/* ═══════════════════════ TOKEN TEMA ═══════════════════════ */

export const BL = {
  region: '#303030',
  panel: '#3D3D3D',
  field: '#545454',
  fieldHover: '#656565',
  fieldEdit: '#1D1D1D',
  sel: '#4772B3',
  selHover: '#5281C6',
  selDark: '#42608D',
  menu: '#181818',
  text: '#E6E6E6',
  textDim: '#9E9E9E',
  /** status animasi (wcol_state): key di frame ini / beranimasi (olive-gold Blender 4) */
  keyed: '#B39C2A',
  animated: '#53994E',
} as const;

/** Gaya kontainer popup/menu bersama (Blender 4.2 wcol_menu_back). */
export const BL_MENU_CLS =
  'rounded-[6px] bg-[#181818] p-[4px] text-[11px] text-[#E6E6E6] shadow-[0_6px_20px_rgba(0,0,0,0.55)]';

export const AXIS_COLOR = { x: '#E5484D', y: '#7FBF3F', z: '#3D8BEF' } as const;

type Join = 'single' | 'round' | 'top' | 'mid' | 'bot' | 'left' | 'center' | 'right';
/** Sudut field: grup kolom (top/mid/bot) atau baris (left/center/right) hanya membulat di sisi luar. */
const joinRadius = (j: Join | undefined): string => {
  switch (j) {
    case 'top':
      return 'rounded-t-[4px]';
    case 'mid':
    case 'center':
      return '';
    case 'bot':
      return 'rounded-b-[4px]';
    case 'left':
      return 'rounded-l-[4px]';
    case 'right':
      return 'rounded-r-[4px]';
    default:
      return 'rounded-[4px]';
  }
};

/* ═══════════════════════ DEKORATOR KEY (◆ di kanan field) ═══════════════════════ */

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
      className="group flex h-[20px] w-[20px] shrink-0 cursor-pointer items-center justify-center"
    >
      {active ? (
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="text-[#E6E6E6] group-hover:text-white">
          <path d="M5 0.6L9.4 5L5 9.4L0.6 5Z" fill="currentColor" />
        </svg>
      ) : (
        <span className="h-[4px] w-[4px] rounded-full bg-[#8A8A8A] group-hover:h-[6px] group-hover:w-[6px] group-hover:bg-[#CFCFCF]" />
      )}
    </button>
  );
}

/* ═══════════════════════ EKSPRESI ANGKA (ketik di field) ═══════════════════════ */

const LEN_UNIT: Record<string, number> = { km: 1000, m: 1, cm: 0.01, mm: 0.001 };

/** Evaluasi ekspresi aritmetika aman (tanpa eval): + − × ÷ ^ ( ), pi, e, sqrt/abs/sin/cos/tan/min/max, satuan. */
export function evalNumberExpr(src: string, unit = ''): number | null {
  const u = unit.trim().toLowerCase();
  const s = src.trim().replace(/,/g, '.').replace(/°/g, '').toLowerCase();
  if (!s) return null;
  let i = 0;
  const peek = () => s[i];
  const ws = () => {
    while (s[i] === ' ') i++;
  };
  const fn: Record<string, (...a: number[]) => number> = {
    sqrt: Math.sqrt,
    abs: Math.abs,
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    min: Math.min,
    max: Math.max,
    round: Math.round,
    floor: Math.floor,
    ceil: Math.ceil,
  };
  const primary = (): number => {
    ws();
    const c = peek();
    if (c === '(') {
      i++;
      const v = expr();
      ws();
      if (peek() !== ')') throw new Error('kurung');
      i++;
      return v;
    }
    if (c === '-') {
      i++;
      return -power();
    }
    if (c === '+') {
      i++;
      return power();
    }
    const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/.exec(s.slice(i));
    if (num) {
      i += num[0].length;
      let v = Number.parseFloat(num[0]);
      ws();
      // satuan sesudah angka: panjang dikonversi bila field bersatuan meter, satuan lain diabaikan
      const word = /^[a-z%]+/.exec(s.slice(i));
      if (word && !(word[0] in fn) && word[0] !== 'pi') {
        i += word[0].length;
        if (u === 'm' && word[0] in LEN_UNIT) v *= LEN_UNIT[word[0]];
      }
      return v;
    }
    const id = /^[a-z]+/.exec(s.slice(i));
    if (id) {
      i += id[0].length;
      if (id[0] === 'pi') return Math.PI;
      if (id[0] === 'e') return Math.E;
      const f = fn[id[0]];
      if (!f) throw new Error('nama');
      ws();
      if (peek() !== '(') throw new Error('kurung');
      i++;
      const args = [expr()];
      ws();
      while (peek() === ',') {
        i++;
        args.push(expr());
        ws();
      }
      if (peek() !== ')') throw new Error('kurung');
      i++;
      return f(...args);
    }
    throw new Error('token');
  };
  const power = (): number => {
    const b = primary();
    ws();
    if (peek() === '^') {
      i++;
      return Math.pow(b, power());
    }
    return b;
  };
  const term = (): number => {
    let v = power();
    for (;;) {
      ws();
      const c = peek();
      if (c === '*' || c === 'x' || c === '×') {
        i++;
        v *= power();
      } else if (c === '/' || c === '÷') {
        i++;
        v /= power();
      } else return v;
    }
  };
  const expr = (): number => {
    let v = term();
    for (;;) {
      ws();
      const c = peek();
      if (c === '+') {
        i++;
        v += term();
      } else if (c === '-') {
        i++;
        v -= term();
      } else return v;
    }
  };
  try {
    const v = expr();
    ws();
    if (i < s.length) return null;
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

/* ═══════════════════════ NUMBER FIELD / SLIDER ═══════════════════════ */

const fmtNum = (v: number, digits: number) => {
  const t = v.toFixed(digits);
  return t === '-0' || /^-0\.0+$/.test(t) ? t.slice(1) : t;
};

/**
 * Number field Blender. Label di dalam kiri, nilai di kanan (seperti panel Transform sidebar N).
 *  - number field biasa (segitiga ‹ › saat hover); batas `min`/`max` tetap berlaku saat seret/ketik.
 *  - faktor 0..1, satuan %, atau `slider` → slider: bar isian biru di latar field.
 *  - `join` = posisi dalam grup field gabungan (top/mid/bot kolom, left/center/right baris).
 */
interface ScrubProps {
  /** Isinya nomor frame di playhead: Timeline menulisnya langsung selama digeser. */
  playhead?: boolean;
  /** Nilai tanpa batas (posisi dunia dsb.): number field biasa, kepekaan `perPx` per piksel (Shift ×0.1). */
  unbounded?: boolean;
  perPx?: number;
  /** Rentang ±range untuk nilai tanpa batas: menentukan kepekaan seret, ketik bebas. */
  range?: number;
  /** Rentang mulai 0 yang ujungnya jarang dipakai: di sekitar nilai ini dan di bawahnya digeser paling halus. */
  soft?: number;
  /** Nilai bawaan untuk Backspace saat hover. */
  resetTo?: number;
  /** Tidak dipakai lagi (dipertahankan agar pemanggil lama tetap kompatibel). */
  labelWidth?: number;
  stacked?: boolean;
  axis?: 'x' | 'y' | 'z';
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  digits?: number;
  unit?: string;
  disabled?: boolean;
  join?: Join;
  /** Paksa gaya slider (true) atau number field (false); bawaan: slider untuk faktor 0..1 / persen. */
  slider?: boolean;
  title?: string;
  keyed?: boolean;
  onToggleKey?: () => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onChange: (next: number) => void;
}
type ScrubActions = Pick<ScrubProps, 'onToggleKey' | 'onDragStart' | 'onDragEnd' | 'onChange'>;
/** Yang selalu terbaru walau field-nya tidak digambar ulang. `draws` = berapa kali panelnya sudah digambar. */
type ScrubLink = ScrubActions & { value: number; draws: number; held: boolean };

/** Field angka Blender: seret, klik untuk mengetik, panah untuk satu langkah. Digambar ulang hanya kalau isinya berubah:
 *  panel penuh field, dan saat satu slider diseret yang lain tidak perlu ikut. */
export function BlenderScrub({ onToggleKey, onDragStart, onDragEnd, onChange, ...look }: ScrubProps) {
  const act = useRef<ScrubLink>(null!), was = act.current;
  act.current = { onToggleKey, onDragStart, onDragEnd, onChange, value: look.value, draws: (was?.draws ?? 0) + 1, held: was?.held ?? false };
  // Yang sedang diseret ikut digambar bersama panelnya, supaya angka yang diterima selalu menang.
  return <ScrubField {...look} act={act} canKey={!!onToggleKey} beat={act.current.held ? act.current.draws : 0} />;
}
const ScrubField = memo(function ScrubField({
  label,
  value,
  min,
  max,
  step = 0.1,
  digits = 2,
  unit = '',
  disabled = false,
  keyed,
  unbounded = false,
  perPx,
  range,
  soft,
  resetTo,
  join,
  slider,
  title,
  playhead,
  act,
  canKey,
}: Omit<ScrubProps, keyof ScrubActions> & { act: RefObject<ScrubLink>; canKey: boolean; beat: number }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [hover, setHover] = useState<null | 'body' | 'left' | 'right'>(null);
  const [dragging, setDragging] = useState(false);
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const drag = useRef<{
    x: number; acc: number; moved: boolean; locked: boolean; zone: 'body' | 'left' | 'right'; scrub: Scrub;
    /** Nilai terakhir yang dikirim, angka terakhir yang terlihat, dan sejak kapan kiriman belum terjawab. */
    sent: number; shown: number; asked: number; draws: number;
  } | null>(null);
  // Angka yang baru dikirim tampil saat itu juga, sampai panelnya menjawab dengan angka yang diterima.
  const [sent, setSent] = useState<{ v: number; draws: number } | null>(null);
  const shown = sent && sent.draws === act.current.draws ? sent.v : value;
  const now = useRef(shown);
  now.current = shown;

  // aturan Blender: slider hanya untuk faktor (0..1) / persen / rentang tampilan eksplisit; selain itu number field
  const isSlider = slider ?? ((!unbounded && min >= 0 && max <= 1) || unit.trim() === '%');
  const lo = range != null ? -range : min;
  const hi = range != null ? range : max;
  const span = Math.max(1e-9, hi - lo);
  const scale: ScrubScale = { min: lo, max: hi, step, free: unbounded, perPx: range == null ? perPx : undefined, soft };
  const hardClamp = (v: number) => (unbounded ? v : Math.min(max, Math.max(min, v)));
  const fine = (v: number, extra = 0) => +v.toFixed(Math.min(10, Math.max(digits + extra, 3)));
  const defaultValue = resetTo ?? (unbounded || (min <= 0 && max >= 0) ? 0 : min);

  useEffect(() => {
    if (!editing) return;
    const el = inputRef.current;
    el?.focus();
    el?.select();
  }, [editing]);

  const send = (v: number) => {
    const link = act.current;
    now.current = v;
    setSent({ v, draws: link.draws });
    link.onChange(v);
  };
  const apply = (v: number) => {
    act.current.onDragStart?.();
    send(hardClamp(v));
    act.current.onDragEnd?.();
  };
  const stepBy = (dir: number) => apply(fine(now.current + dir * nudge(now.current, scale)));

  const startEdit = () => {
    setDraft(String(fine(shown, 2)).replace(/\.?0+$/, (m) => (m.startsWith('.') ? '' : m)));
    setEditing(true);
  };
  const commitEdit = () => {
    setEditing(false);
    const v = evalNumberExpr(draft, unit);
    if (v !== null) apply(v);
  };
  /** Tab / Shift-Tab: lompat ke field berikut / sebelumnya (urutan dokumen). */
  const tabTo = (dir: 1 | -1) => {
    const all = [...document.querySelectorAll<HTMLElement>('[data-bl-num]')].filter((el) => el.offsetParent !== null);
    const idx = all.indexOf(fieldRef.current!);
    const nx = all[idx + dir];
    commitEdit();
    if (nx) setTimeout(() => nx.dispatchEvent(new CustomEvent('bl-edit')), 0);
  };
  useEffect(() => {
    const el = fieldRef.current;
    if (!el) return;
    const onEdit = () => startEdit();
    el.addEventListener('bl-edit', onEdit);
    return () => el.removeEventListener('bl-edit', onEdit);
  });

  // Ctrl-Wheel = satu langkah (listener non-pasif agar zoom browser tidak ikut)
  useEffect(() => {
    const el = fieldRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey || disabled || editing) return;
      e.preventDefault();
      e.stopPropagation();
      stepBy(Math.sign(-e.deltaY));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  // Tombol saat hover: Backspace = bawaan, Minus = negasi, Ctrl-C/V = salin/tempel, Enter = ketik
  useEffect(() => {
    if (!hover || editing || disabled) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const k = e.key.toLowerCase();
      const ctrl = e.ctrlKey || e.metaKey;
      let handled = true;
      if (k === 'backspace' && !ctrl) apply(defaultValue);
      else if ((k === '-' || k === 'subtract') && !ctrl) {
        if (unbounded || min < 0) apply(-now.current);
      } else if (ctrl && k === 'c') void navigator.clipboard?.writeText(String(fine(now.current, 2))).catch(() => undefined);
      else if (ctrl && k === 'v') {
        void navigator.clipboard
          ?.readText()
          .then((txt) => {
            const v = evalNumberExpr(txt, unit);
            if (v !== null) apply(v);
          })
          .catch(() => undefined);
      } else if (k === 'enter') startEdit();
      else handled = false;
      if (handled) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  const zoneAt = (clientX: number): 'body' | 'left' | 'right' => {
    if (isSlider) return 'body';
    const r = fieldRef.current?.getBoundingClientRect();
    if (!r) return 'body';
    if (clientX - r.left < 14) return 'left';
    if (r.right - clientX < 14) return 'right';
    return 'body';
  };
  const pct = isSlider ? Math.max(0, Math.min(1, (Math.max(lo, Math.min(hi, shown)) - lo) / span)) * 100 : 0;
  const bg = keyed ? BL.keyed : hover || dragging ? BL.fieldHover : BL.field;
  const txt = keyed ? 'text-[#141414]' : 'text-[#E6E6E6]';

  const field = (
    <div
      ref={fieldRef}
      data-bl-num=""
      role="spinbutton"
      aria-label={label || undefined}
      aria-valuenow={shown}
      aria-valuemin={unbounded ? undefined : min}
      aria-valuemax={unbounded ? undefined : max}
      title={title ?? (label ? `${label}: ${fmtNum(shown, digits)}${unit}` : undefined)}
      onPointerEnter={(e) => setHover(zoneAt(e.clientX))}
      onPointerLeave={() => !drag.current && setHover(null)}
      onPointerDown={(e) => {
        if (editing) return;
        if (e.button === 2) return;
        if (e.button !== 0) return;
        e.preventDefault();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* ditekan lagi sebelum kunci kursor yang tadi selesai dilepas */
        }
        drag.current = { x: e.clientX, acc: 0, moved: false, locked: false, zone: zoneAt(e.clientX), scrub: new Scrub(shown, e.timeStamp), sent: shown, shown: act.current.value, asked: 0, draws: 0 };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) {
          const z = zoneAt(e.clientX);
          if (z !== hover) setHover(z);
          return;
        }
        // Kursor dikunci dan disembunyikan selama diseret: yang dibaca gerakannya, bukan letaknya.
        const locked = document.pointerLockElement === e.currentTarget, was = d.x;
        d.x = e.clientX;
        let dx = locked ? e.movementX / movementUnit() : e.clientX - was;
        if (locked !== d.locked) {
          // Pas dikunci, kursornya dipindah sistem: gerakan itu bukan dari tangan.
          d.locked = locked;
          dx = 0;
        }
        if (!d.moved) {
          d.acc += dx;
          if (Math.abs(d.acc) < 3) return;
          d.moved = act.current.held = true;
          dx = d.acc;
          setDragging(true);
          act.current.onDragStart?.();
          try {
            const req = (e.currentTarget as HTMLElement).requestPointerLock?.() as unknown as Promise<void> | undefined;
            req?.catch?.(() => undefined);
          } catch {
            /* tanpa kunci pointer: pakai posisi kursor */
          }
        }
        const link = act.current;
        // Penerimanya bisa punya batas sendiri. Kalau angkanya tidak ikut berubah, lanjut dari angka yang diterima.
        if (link.value !== d.shown) Object.assign(d, { shown: link.value, asked: 0 });
        else if (d.asked && link.draws > d.draws && e.timeStamp - d.asked > 60 && Math.abs(d.sent - link.value) > step * 3 + perPixel(link.value, scale) * 12) {
          d.scrub.at = d.sent = link.value;
          d.asked = 0;
        }
        let v = d.scrub.move(dx, e.timeStamp, scale, e.shiftKey ? 0.1 : 1);
        const grid = e.ctrlKey ? notch(v, scale) : e.shiftKey ? step * 0.1 : step;
        // Tepat di batasnya tidak dibulatkan: batasnya selalu bisa dicapai.
        if (unbounded || (v !== lo && v !== hi)) v = hardClamp(fine(Math.round(v / grid) * grid, e.shiftKey ? 1 : 0));
        if (v === d.sent) return;
        d.sent = v;
        if (!d.asked) Object.assign(d, { asked: e.timeStamp, draws: link.draws });
        send(v);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        act.current.held = false;
        if (document.pointerLockElement) document.exitPointerLock();
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        setDragging(false);
        if (!d) return;
        if (d.moved) {
          act.current.onDragEnd?.();
          return;
        }
        if (d.zone === 'left') stepBy(-1);
        else if (d.zone === 'right') stepBy(1);
        else startEdit();
      }}
      onPointerCancel={() => {
        drag.current = null;
        act.current.held = false;
        setDragging(false);
      }}
      onContextMenu={(e) => editing && e.preventDefault()}
      className={`bl-field relative h-[20px] min-w-0 flex-1 select-none overflow-hidden ${joinRadius(join)} ${
        editing ? 'cursor-text' : dragging ? 'cursor-none' : 'cursor-ew-resize'
      }`}
      style={{ background: editing ? BL.fieldEdit : bg }}
    >
      {isSlider && !editing && (
        <div className="absolute inset-y-0 left-0" style={{ width: `${pct}%`, background: keyed ? '#A8961F' : hover || dragging ? BL.selHover : BL.sel }} />
      )}
      {editing ? (
        <input
          ref={inputRef}
          type="text"
          spellCheck={false}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitEdit}
          onPointerDown={(e) => {
            if (e.button === 2) {
              e.preventDefault();
              setEditing(false);
            }
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') commitEdit();
            else if (e.key === 'Escape') setEditing(false);
            else if (e.key === 'Tab') {
              e.preventDefault();
              tabTo(e.shiftKey ? -1 : 1);
            }
          }}
          className="absolute inset-0 h-full w-full bg-transparent px-[8px] text-left text-[11px] text-white tabular-nums outline-none selection:bg-[#4772B3]"
        />
      ) : (
        <>
          {!isSlider && hover && !disabled && (
            <>
              <span className={`absolute inset-y-0 left-0 flex w-[14px] items-center justify-center ${hover === 'left' ? 'bg-white/10' : ''}`}>
                <svg width="5" height="8" viewBox="0 0 5 8" aria-hidden="true">
                  <path d="M4.2 0.8L1 4L4.2 7.2" fill="none" stroke={hover === 'left' ? '#FFFFFF' : '#BDBDBD'} strokeWidth="1.3" />
                </svg>
              </span>
              <span className={`absolute inset-y-0 right-0 flex w-[14px] items-center justify-center ${hover === 'right' ? 'bg-white/10' : ''}`}>
                <svg width="5" height="8" viewBox="0 0 5 8" aria-hidden="true">
                  <path d="M0.8 0.8L4 4L0.8 7.2" fill="none" stroke={hover === 'right' ? '#FFFFFF' : '#BDBDBD'} strokeWidth="1.3" />
                </svg>
              </span>
            </>
          )}
          <div className={`relative flex h-full items-center gap-2 text-[11px] ${txt} ${label ? 'justify-between' : 'justify-center'} ${!isSlider && hover && !disabled ? 'px-[15px]' : 'px-[8px]'}`}>
            {label && <span className="min-w-0 truncate">{label}</span>}
            <span data-fr={playhead ? '1' : undefined} className={`${playhead ? 'tl-live ' : ''}shrink-0 whitespace-nowrap tabular-nums`}>{fmtNum(shown, digits) + (unit.trim() ? unit : '')}</span>
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className={`flex items-center ${join === 'top' || join === 'mid' ? 'mb-px' : ''} ${disabled ? 'pointer-events-none opacity-50' : ''}`}>
      {field}
      {canKey && <KeyDiamondBtn active={!!keyed} onClick={() => act.current.onToggleKey?.()} />}
    </div>
  );
});

/* ═══════════════════════ TATA LETAK ═══════════════════════ */

/** Baris properti terbelah (layout "use_property_split"): label rata kanan di kolom kiri, kontrol di kanan. */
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
    <div data-prop={label || undefined} className={`flex gap-[6px] ${alignTop ? 'items-start' : 'items-center'}`}>
      <div className={`w-[40%] max-w-[110px] shrink-0 truncate text-right text-[11px] leading-[20px] text-[#E6E6E6]`}>{label}</div>
      <div className="min-w-0 flex-1">{children}</div>
      {rightKey ? <div className={alignTop ? 'pt-0' : ''}>{rightKey}</div> : null}
    </div>
  );
}

/** Checkbox Blender: kotak 14 px (#545454 / biru #4772B3 + centang putih), label di kanan. */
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
      className="group flex h-[20px] cursor-pointer select-none items-center gap-[6px] text-[11px] text-[#E6E6E6]"
    >
      <span
        role="checkbox"
        aria-checked={checked}
        className={`flex h-[14px] w-[14px] shrink-0 items-center justify-center rounded-[3px] ${
          checked ? 'bg-[#4772B3] group-hover:bg-[#5281C6]' : 'bg-[#545454] group-hover:bg-[#656565]'
        }`}
      >
        {checked && (
          <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path d="M2.4 6.3L4.9 8.7L9.7 3.4" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      <span className="truncate">{label}</span>
    </div>
  );
}

const Chevron = ({ open }: { open: boolean }) => (
  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
    {open ? (
      <path d="M2 3.6L5 6.6L8 3.6" fill="none" stroke="#CFCFCF" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    ) : (
      <path d="M3.6 2L6.6 5L3.6 8" fill="none" stroke="#CFCFCF" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    )}
  </svg>
);

/**
 * Panel Blender: latar #3D3D3D bersudut 4 px, header berisi chevron ▼/► + judul (klik = buka/tutup).
 * Ctrl-klik header panel tertutup = buka panel ini & tutup panel lain di wadah yang sama (seperti Blender).
 */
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
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onSolo = (e: Event) => setOpen(e.target === el);
    el.addEventListener('bl-panel-solo', onSolo);
    return () => el.removeEventListener('bl-panel-solo', onSolo);
  }, []);
  return (
    <div ref={ref} data-bl-panel="" className="mx-[5px] my-[5px] rounded-[4px] bg-[#3D3D3D]">
      <div
        onClick={(e) => {
          if (e.ctrlKey && !open) {
            const host = ref.current?.parentElement;
            host?.querySelectorAll(':scope > [data-bl-panel]').forEach((p) => p.dispatchEvent(new Event('bl-panel-solo')));
            if (!host) setOpen(true);
            return;
          }
          setOpen((v) => !v);
        }}
        className="flex h-[24px] cursor-pointer select-none items-center justify-between pl-[7px] pr-[6px] text-[11px] text-[#E6E6E6]"
      >
        <div className="flex min-w-0 items-center gap-[6px]">
          <Chevron open={open} />
          <span className="truncate">{title}</span>
        </div>
        {rightSlot && (
          <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-1">
            {rightSlot}
          </div>
        )}
      </div>
      {open && <div className="flex flex-col gap-[4px] px-[10px] pb-[10px] pt-[2px]">{children}</div>}
    </div>
  );
}

/** Tab kategori ala tab workspace Blender: tab aktif = latar panel, lainnya teks redup tanpa latar. */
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
    <div role="tablist" className="flex shrink-0 items-end gap-[2px] overflow-x-auto bg-[#232323] px-[4px] pt-[3px]">
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.id)}
            className={`flex shrink-0 cursor-pointer items-center gap-[5px] whitespace-nowrap rounded-t-[4px] border border-b-0 ${dense ? 'h-[22px] px-[8px]' : 'h-[24px] px-[10px]'} text-[11px] ${
              on ? 'border-[#1A1A1A] bg-[#303030] text-white' : 'border-transparent text-[#9E9E9E] hover:bg-[#2B2B2B] hover:text-[#E6E6E6]'
            }`}
          >
            {t.label}
            {t.dot && <span className="h-[5px] w-[5px] rotate-45 bg-[#E6E6E6]" />}
            {t.badge != null && t.badge !== 0 && <span className="text-[10px] tabular-nums text-[#9E9E9E]">{t.badge}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Enum terekspansi Blender (radio): tombol bergabung, pilihan aktif biru #4772B3. */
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
    <div className="flex gap-px">
      {items.map((it, i) => {
        const on = it.id === value;
        const r = items.length === 1 ? 'rounded-[4px]' : i === 0 ? 'rounded-l-[4px]' : i === items.length - 1 ? 'rounded-r-[4px]' : '';
        return (
          <button
            key={it.id}
            type="button"
            title={it.title}
            onClick={() => onChange(it.id)}
            className={`flex h-[20px] min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 whitespace-nowrap px-[6px] text-[11px] ${r} ${
              on ? 'bg-[#4772B3] text-white hover:bg-[#5281C6]' : 'bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]'
            }`}
          >
            <span className="truncate">{it.label}</span>
            {it.dot && <span className="h-[5px] w-[5px] shrink-0 rotate-45 bg-current" />}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Tombol operator Blender: #545454 (hover #656565), aktif/tertekan biru #4772B3.
 * `ghost` = tanpa emboss (seperti tombol menu di header); `danger` = peringatan (merah redup).
 */
export function Btn({
  children,
  onClick,
  title,
  variant = 'default',
  disabled,
  active,
  className = '',
  join,
  submit,
}: {
  children: ReactNode;
  onClick?: () => void;
  /** Tombol kirim formulir. */
  submit?: boolean;
  title?: string;
  variant?: 'default' | 'primary' | 'danger' | 'ghost';
  disabled?: boolean;
  active?: boolean;
  className?: string;
  join?: Join;
}) {
  const v = active
    ? 'bg-[#4772B3] text-white hover:bg-[#5281C6]'
    : variant === 'danger'
      ? 'bg-[#7A3434] text-white hover:bg-[#8C3D3D]'
      : variant === 'ghost'
        ? 'text-[#E6E6E6] hover:bg-[#545454]/60'
        : 'bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]';
  return (
    <button
      type={submit ? 'submit' : 'button'}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-[20px] cursor-pointer items-center justify-center gap-[5px] whitespace-nowrap px-[8px] text-[11px] disabled:cursor-default disabled:opacity-50 ${joinRadius(join)} ${v} ${className}`}
    >
      {children}
    </button>
  );
}

/* ═══════════════════════ POPOVER & MENU ═══════════════════════ */

/**
 * Popover Blender (#181818, sudut 6 px) dengan panah segitiga menunjuk tombol pemanggilnya.
 * `arrowX` = posisi panah dari kiri (px); popover diletakkan pemanggil (absolute).
 */
export function BlenderPopover({ children, arrowX = 18, className = '', width }: { children: ReactNode; arrowX?: number; className?: string; width?: number }) {
  return (
    <div className={`relative rounded-[6px] bg-[#181818] shadow-[0_4px_16px_rgba(0,0,0,0.45)] ${className}`} style={width ? { width } : undefined}>
      {children}
      <div
        className="absolute -bottom-[6px] h-0 w-0 border-x-[6px] border-t-[6px] border-x-transparent border-t-[#181818]"
        style={{ left: arrowX - 6 }}
      />
    </div>
  );
}

/** Judul bagian di menu (teks redup, tanpa interaksi). */
export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="flex h-[20px] items-center px-[8px] text-[11px] text-[#9E9E9E]">{children}</div>;
}

export function MenuSep() {
  return <div className="mx-[4px] my-[3px] h-px bg-[#2E2E2E]" />;
}

/**
 * Item menu Blender: baris 22 px, hover/aktif = biru #4772B3 bersudut 3 px, ikon di kiri,
 * keterangan / pintasan rata kanan berwarna redup.
 */
export function MenuItem({
  icon,
  label,
  meta,
  active,
  disabled,
  onClick,
  onDoubleClick,
  title,
}: {
  icon?: ReactNode;
  label: ReactNode;
  meta?: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      className={`group flex h-[22px] w-full cursor-pointer items-center gap-[6px] rounded-[3px] px-[8px] text-left text-[11px] disabled:cursor-default disabled:opacity-50 ${
        active ? 'bg-[#4772B3] text-white' : 'text-[#E6E6E6] hover:bg-[#4772B3] hover:text-white'
      }`}
    >
      <span className="flex w-[16px] shrink-0 items-center justify-center">{icon}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {meta != null && meta !== '' && (
        <span className={`shrink-0 pl-3 text-[10.5px] ${active ? 'text-[#DCE6F6]' : 'text-[#9E9E9E] group-hover:text-[#DCE6F6]'}`}>{meta}</span>
      )}
    </button>
  );
}

/**
 * Select menu Blender (latar gelap #282828 + chevron), membuka daftar pilihan bergaya menu.
 * Popup dirender lewat `createPortal` ke `document.body` (`position: fixed`) agar tidak pernah
 * terpotong oleh `overflow-y-auto` / `overflow-hidden` pada panel kanan maupun viewport,
 * dan otomatis membalik ke atas saat ruang bawah tidak cukup.
 */
export function BlenderSelect<T extends string>({
  value,
  items,
  onChange,
  placeholder,
  title,
  disabled = false,
  className = '',
  triggerClassName = '',
  ariaLabel,
}: {
  value: T;
  items: Array<{ id: T; label: string; title?: string; group?: string }>;
  onChange: (id: T) => void;
  placeholder?: string;
  title?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number; minWidth: number; maxWidth: number; maxHeight: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const computePos = useCallback(() => {
    const el = ref.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const pad = 8;
    const gap = 2;
    const estRows = items.length + new Set(items.map((x) => x.group).filter(Boolean)).size;
    const estH = Math.min(340, Math.max(44, estRows * 22 + 12));
    const spaceBelow = window.innerHeight - r.bottom - pad - gap;
    const spaceAbove = r.top - pad - gap;
    const openUp = spaceBelow < Math.min(estH, 180) && spaceAbove > spaceBelow;
    const avail = Math.max(80, Math.min(340, openUp ? spaceAbove : spaceBelow));
    const heightUsed = Math.min(estH, avail);
    const top = openUp ? Math.max(pad, r.top - gap - heightUsed) : r.bottom + gap;
    const minWidth = Math.max(r.width, 130);
    const maxWidth = Math.min(360, window.innerWidth - pad * 2);
    const left = Math.max(pad, Math.min(r.left, window.innerWidth - pad - Math.min(maxWidth, Math.max(minWidth, 220))));
    return { left, top, minWidth, maxWidth, maxHeight: avail };
  }, [items]);

  useLayoutEffect(() => {
    if (!open) return;
    setPos(computePos());
  }, [open, computePos]);

  useEscape(open, () => setOpen(false));
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !menuRef.current?.contains(t)) setOpen(false);
    };
    const onScroll = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onResize = () => setOpen(false);
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  // Koreksi posisi bila tinggi nyata popup (setelah render) berbeda saat membuka ke atas
  useLayoutEffect(() => {
    if (!open || !pos || !menuRef.current || !ref.current) return;
    const mr = menuRef.current.getBoundingClientRect();
    const tr = ref.current.getBoundingClientRect();
    const pad = 8;
    const gap = 2;
    let nextLeft = pos.left;
    let nextTop = pos.top;
    if (mr.right > window.innerWidth - pad) {
      nextLeft = Math.max(pad, window.innerWidth - pad - mr.width);
    }
    const isAbove = pos.top < tr.top;
    if (isAbove) {
      nextTop = Math.max(pad, tr.top - gap - mr.height);
    } else if (mr.bottom > window.innerHeight - pad) {
      nextTop = Math.max(pad, window.innerHeight - pad - mr.height);
    }
    if (Math.abs(nextLeft - pos.left) > 1 || Math.abs(nextTop - pos.top) > 1) {
      setPos((p) => (p ? { ...p, left: nextLeft, top: nextTop } : p));
    }
  }, [open, pos]);

  const cur = items.find((x) => x.id === value);
  return (
    <div ref={ref} className={`relative min-w-0 ${className}`} data-bl-select>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        title={title ?? cur?.title ?? cur?.label}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`flex h-[20px] w-full cursor-pointer items-center gap-2 rounded-[4px] pl-[8px] pr-[6px] text-left text-[11px] disabled:cursor-default disabled:opacity-45 ${
          open ? 'bg-[#4772B3] text-white' : `bg-[#282828] hover:bg-[#323232] ${cur ? 'text-[#E6E6E6]' : 'text-[#9E9E9E]'}`
        } ${triggerClassName}`}
      >
        <span className="min-w-0 flex-1 truncate">{cur?.label ?? placeholder ?? ''}</span>
        <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true" className="shrink-0">
          <path d="M1.2 2.6L4 5.4L6.8 2.6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open &&
        pos &&
        createPortal(
          <div
            ref={menuRef}
            data-bl-select-menu=""
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: pos.left,
              top: pos.top,
              minWidth: pos.minWidth,
              maxWidth: pos.maxWidth,
              maxHeight: pos.maxHeight,
              zIndex: 9999,
            }}
            className="overflow-y-auto rounded-[6px] bg-[#181818] p-[4px] shadow-[0_6px_22px_rgba(0,0,0,0.65)]"
          >
            {items.map((it, i) => (
              <div key={it.id || '_' + i}>
                {it.group && it.group !== items[i - 1]?.group && (
                  <>
                    {i > 0 && <MenuSep />}
                    <MenuLabel>{it.group}</MenuLabel>
                  </>
                )}
                <MenuItem
                  label={it.label}
                  title={it.title}
                  active={it.id === value}
                  icon={
                    it.id === value ? (
                      <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                        <path d="M2.4 6.3L4.9 8.7L9.7 3.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : null
                  }
                  onClick={() => {
                    onChange(it.id);
                    setOpen(false);
                  }}
                />
              </div>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
}

/** Field warna Blender: kotak berisi warna (klik = pemilih warna sistem). */
export function BlenderColor({ value, onChange, title }: { value: string; onChange: (hex: string) => void; title?: string }) {
  return (
    <label title={title ?? value} className="relative flex h-[20px] w-full cursor-pointer overflow-hidden rounded-[4px] bg-[#282828] p-[2px] hover:bg-[#323232]">
      <span className="h-full w-full rounded-[3px]" style={{ background: value }} />
      <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#888888'} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
    </label>
  );
}

/** Teks info Blender (ikon "i" + teks, tanpa kotak warna). */
export function InfoLabel({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  return (
    <div className="flex items-start gap-[6px] text-[11px] leading-[16px] text-[#CFCFCF]">
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="mt-[1px] shrink-0">
        {tone === 'warn' ? (
          <path d="M7 1.5L13 12.5H1Z" fill="none" stroke="#E6A23C" strokeWidth="1.2" strokeLinejoin="round" />
        ) : (
          <circle cx="7" cy="7" r="5.6" fill="none" stroke="#CFCFCF" strokeWidth="1.2" />
        )}
        <path d={tone === 'warn' ? 'M7 5.2V8.6M7 10.2V10.4' : 'M7 6.2V10M7 4.1V4.3'} stroke={tone === 'warn' ? '#E6A23C' : '#CFCFCF'} strokeWidth="1.3" strokeLinecap="round" />
      </svg>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
