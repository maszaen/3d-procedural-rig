import type { RigmoSession } from '../rigmoSession';
import { useLive } from './live';

/* Status mode di bar atas, gaya status bar Blender: teks netral + chip tombol bergaris tipis.
   Menggantikan banner berwarna yang dulu menutupi bagian atas viewport. */

type Hint = { k: string; d: string };

function Key({ k }: { k: string }) {
  return (
    <span className="inline-flex h-[15px] min-w-[15px] items-center justify-center rounded-[3px] border border-[#5A5A5A] px-[3px] text-[10px] leading-none text-[#D0D0D0]">
      {k}
    </span>
  );
}

/** Chip yang tidak muat turun ke baris tersembunyi: hilang utuh, tidak pernah terpotong di tengah kata. */
function Hints({ items }: { items: Hint[] }) {
  if (!items.length) return null;
  return (
    <span className="flex h-[17px] min-w-0 flex-wrap items-center overflow-hidden" style={{ flex: '0 1000 auto' }}>
      {/* spacer 0px: baris pertama tidak pernah dipaksa memuat chip yang tidak cukup tempat */}
      <span className="h-[17px] w-0 shrink-0" />
      {items.map((h, i) => (
        <span key={h.k + h.d} className={`inline-flex h-[17px] shrink-0 items-center gap-[4px] ${i ? 'ml-[10px]' : ''}`}>
          {h.k.split(' ').map((k) => (
            <Key key={k} k={k} />
          ))}
          <span>{h.d}</span>
        </span>
      ))}
    </span>
  );
}

export function HeaderStatus({ session }: { session: RigmoSession }) {
  const camId = session.activeCameraAtPlayhead.id;
  const onKey = () => (['transform', 'lens', 'shake', 'optics'] as const).some((c) => session.hasKeyAtFrame(camId, c));
  useLive(session, { calm: () => (session.autoKey ? `${session.frame}|${onKey()}` : `${session.previewActive}`) });
  let title: string | null = null;
  let rec = false;
  let detail: string | null = null;
  let hints: Hint[] = [];

  if (session.pickMode) {
    title = 'Eyedropper';
    detail = `Klik objek atau mesh di viewport untuk ${
      session.pickMode.purpose === 'track'
        ? 'target Track To (Rotasi)'
        : session.pickMode.purpose === 'follow'
          ? 'target Follow Position'
          : session.pickMode.purpose === 'graphic'
            ? 'ditunjuk grafis'
            : 'Focus Object'
    }`;
    hints = [{ k: 'Esc', d: 'batal' }];
  } else if (session.studioMode === 'animate' && !session.playing && !session.sceneRec) {
    if (session.autoKey) {
      title = 'Auto-key';
      rec = true;
      detail = `Frame ${session.frame}, ${onKey() ? 'memperbarui key yang ada' : 'membuat key baru'}`;
    } else if (session.previewActive) {
      title = 'Pratinjau';
      detail = 'Belum tercatat. Play atau geser playhead untuk batal, klik Auto-key untuk mencatat';
    }
    if (session.spectatorPositioning) {
      if (!title) title = 'Terbang';
      hints = [
        { k: 'W A S D', d: 'gerak' },
        { k: 'E', d: 'naik' },
        { k: 'Q', d: 'turun' },
        { k: 'Shift', d: 'cepat' },
        { k: 'Seret', d: 'bidik' },
      ];
    }
  }

  if (!title) return null;
  return (
    <div
      data-header-status
      className="pointer-events-none flex min-w-0 items-center gap-[10px] overflow-hidden whitespace-nowrap text-[11px] text-[#9E9E9E]"
    >
      <span className="inline-flex shrink-0 items-center gap-[5px] text-[#E6E6E6]">
        {rec && <span className="h-[6px] w-[6px] rounded-full bg-[#D05A5A]" />}
        {title}
      </span>
      {detail && (
        <span className="min-w-0 truncate" style={{ flex: '0 1 auto' }}>
          {detail}
        </span>
      )}
      <Hints items={hints} />
    </div>
  );
}
