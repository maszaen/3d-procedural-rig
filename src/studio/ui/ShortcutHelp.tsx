/** Daftar semua tombol, dikelompokkan dan bisa dicari. Dibuka dengan F1. */
import { useState } from 'react';
import { GESTURES, keyLabel, SHORTCUT_IDS, SHORTCUTS } from '../shortcuts';
import { useEscape } from './escape';

export const Key = ({ k }: { k: string }) => (
  <kbd className="inline-flex h-[16px] min-w-[16px] items-center justify-center rounded-[3px] border border-[#5A5A5A] px-[4px] font-sans text-[10px] leading-none text-[#D6D6D6]">{k}</kbd>
);

export function ShortcutHelp({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  useEscape(true, onClose);
  const rows = [
    ...SHORTCUT_IDS.map((id) => ({ group: SHORTCUTS[id].group, label: SHORTCUTS[id].label, keys: SHORTCUTS[id].hold ? [keyLabel(id)] : keyLabel(id, true).split(' atau ') })),
    ...GESTURES.map((g) => ({ group: g.group, label: g.label, keys: [g.keys] })),
  ].filter((r) => !q || `${r.group} ${r.label} ${r.keys.join(' ')}`.toLowerCase().includes(q.toLowerCase()));
  const groups = [...new Set(rows.map((r) => r.group))];
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/45" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label="Daftar pintasan" className="flex max-h-[82vh] w-[min(980px,94vw)] flex-col overflow-hidden rounded-[6px] bg-[#303030] text-[11px] text-[#E6E6E6] shadow-[0_16px_60px_rgba(0,0,0,0.6)]">
        <div className="flex h-[36px] shrink-0 items-center gap-[10px] border-b border-[#1F1F1F] px-[12px]">
          <span className="text-[12px]">Daftar pintasan</span>
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari tombol atau fungsi"
            aria-label="Cari pintasan"
            className="ml-auto h-[22px] w-[230px] rounded-[4px] bg-[#1D1D1D] px-[8px] outline-none placeholder:text-[#808080] focus:ring-1 focus:ring-[#4772B3]"
          />
          <button type="button" onClick={onClose} className="h-[22px] cursor-pointer rounded-[4px] bg-[#545454] px-[10px] hover:bg-[#656565]">Tutup</button>
        </div>
        <div className="min-h-0 flex-1 gap-[10px] overflow-y-auto p-[10px] [column-gap:10px] sm:columns-2 lg:columns-3">
          {groups.map((g) => (
            <section key={g} className="mb-[10px] break-inside-avoid rounded-[4px] bg-[#3D3D3D] px-[10px] pb-[8px]">
              <h3 className="py-[6px] text-[#9E9E9E]">{g}</h3>
              {rows.filter((r) => r.group === g).map((r) => (
                <div key={r.label + r.keys[0]} className="flex items-start justify-between gap-[10px] py-[2px] leading-[17px]">
                  <span>{r.label}</span>
                  <span className="flex shrink-0 flex-wrap justify-end gap-[3px]">
                    {r.keys.map((k) => <Key key={k} k={k} />)}
                  </span>
                </div>
              ))}
            </section>
          ))}
          {!rows.length && <p className="p-[8px] text-[#9E9E9E]">Tidak ada yang cocok.</p>}
        </div>
      </div>
    </div>
  );
}
