/** Memilih benda dari viewport: tombol pipet, dan kolom nama bendanya. */

/** Tombol eyedropper ala Blender: aktif = klik objek/mesh di viewport (Esc batal). */
export function EyedropperBtn({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      title={active ? 'Click an object or mesh in the viewport (Esc = cancel)' : 'Eyedropper: pick an object or mesh in the viewport'}
      onClick={onClick}
      className={`flex h-[22px] w-[24px] shrink-0 cursor-pointer items-center justify-center rounded-[3px] ${
        active ? 'bg-[#4772B3] text-white' : 'bg-[#545454] text-[#E0E0E0] hover:bg-[#656565]'
      }`}
    >
      <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M10.5 2.5l3 3-1.5 1.5-3-3z" />
        <path d="M9 4l-6.5 6.5L2 14l3.5-.5L12 7" />
      </svg>
    </button>
  );
}

/** Kolom objek (nama "Aktor › Bagian") + eyedropper. */
export function ObjectPickField({ label, picking, onPick }: { label: string; picking: boolean; onPick: () => void }) {
  return (
    <div className="flex w-full items-center gap-1">
      <div className="flex h-[22px] min-w-0 flex-1 items-center truncate rounded-[3px] bg-[#282828] px-2 text-[11.5px] text-[#E6E6E6]" title={label}>
        {picking ? 'Click an object in the viewport…' : label}
      </div>
      <EyedropperBtn active={picking} onClick={onPick} />
    </div>
  );
}
