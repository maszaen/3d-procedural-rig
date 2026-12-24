/**
 * TakeRecorderOverlay.tsx — Tombol rekam take di Playtest (F9) + daftar take terbaru.
 * Take = gerak procedural (jalan, lari, naik/turun kuda, dst.) yang nanti dipasang & di-bake di timeline aktor.
 */
import { fileAction } from './fileActions';
import { useEffect, useState } from 'react';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';

const fmt = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
};

export function TakeRecorderOverlay({ session, stage }: { session: RigmoSession; stage: RigmoStage }) {
  const rec = stage.takeRecorder;
  const [sec, setSec] = useState(0);
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    void session.loadTakeLibrary();
  }, [session]);

  useEffect(() => {
    if (!rec.active) return;
    let raf = 0;
    const tick = () => {
      setSec(rec.seconds);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rec, rec.active]);

  const takes = session.takeLibrary.slice(0, 8);

  return (
    <div className="absolute bottom-3 left-3 z-30 flex flex-col items-start gap-1.5 text-[11px] text-[#E6E6E6]">
      {open && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="w-[280px] rounded-[6px] border border-[#333] bg-[#161616]/95 p-2 shadow-xl"
        >
          <div className="mb-1 flex items-center justify-between">
            <span className="font-medium">Latest take</span>
            <span className="text-[10px] text-[#8A8A8A]">place it in Studio ▸ Actor Animation</span>
          </div>
          {takes.length === 0 && <div className="py-1 text-[10.5px] text-[#8A8A8A]">No takes yet. Press F9 to start recording.</div>}
          {takes.map((t) => (
            <div key={t.id} className="flex h-[24px] items-center gap-1.5 border-t border-[#262626]">
              <span className="w-[34px] shrink-0 text-[10px] text-[#9A9A9A]">
                {t.hasHuman ? '●' : ''}
                {t.hasHorse ? '♞' : ''}
              </span>
              {renaming?.id === t.id ? (
                <input
                  autoFocus
                  value={renaming.name}
                  onChange={(e) => setRenaming({ id: t.id, name: e.target.value })}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                      void session.renameTake(t.id, renaming.name.trim() || t.name);
                      setRenaming(null);
                    } else if (e.key === 'Escape') setRenaming(null);
                  }}
                  onBlur={() => {
                    void session.renameTake(t.id, renaming.name.trim() || t.name);
                    setRenaming(null);
                  }}
                  className="min-w-0 flex-1 rounded-[2px] bg-[#0E0E0E] px-1 text-[11px] outline-none ring-1 ring-[#4772B3]"
                />
              ) : (
                <span
                  className="min-w-0 flex-1 cursor-text truncate"
                  title="Click to rename"
                  onClick={() => setRenaming({ id: t.id, name: t.name })}
                >
                  {t.name}
                </span>
              )}
              <span className="font-mono text-[10px] text-[#8A8A8A]">{(t.n / 24).toFixed(1)}s</span>
              <button
                type="button"
                title="Save this motion recording to a file"
                onClick={() => void fileAction(session, 'gerak', t.id)}
                className="cursor-pointer rounded-[3px] px-1 text-[10px] text-[#9A9A9A] hover:bg-[#3A3A3A] hover:text-white"
              >
                Export
              </button>
              <button
                type="button"
                title="Remove from the library (moves to takes/trash)"
                onClick={() => void session.removeTakeFromLibrary(t.id)}
                className="cursor-pointer rounded-[3px] px-1 text-[#9A9A9A] hover:bg-[#3A2323] hover:text-[#FF8A8A]"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => stage.toggleTakeRecording()}
          title="Record a procedural take (F9). Play the character as usual, press again to stop"
          className={`flex h-[28px] cursor-pointer items-center gap-2 rounded-[6px] border px-2.5 shadow-lg ${
            rec.active ? 'border-[#FF4D4D] bg-[#4A1414]/95 text-white' : 'border-[#333] bg-[#161616]/90 hover:bg-[#222]'
          }`}
        >
          <span className={`h-[10px] w-[10px] rounded-full ${rec.active ? 'animate-pulse bg-[#FF3B3B]' : 'bg-[#C43B3B]'}`} />
          {rec.active ? (
            <>
              <span className="font-medium">REC</span>
              <span className="font-mono">{fmt(sec)}</span>
              <span className="text-[10px] text-[#FFB3B3]">F9 stop</span>
            </>
          ) : (
            <span>Record Take (F9)</span>
          )}
        </button>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setOpen((v) => !v)}
          className="h-[28px] cursor-pointer rounded-[6px] border border-[#333] bg-[#161616]/90 px-2 shadow-lg hover:bg-[#222]"
          title="Take list"
        >
          {session.takeLibrary.length} {session.takeLibrary.length === 1 ? 'take' : 'takes'} {open ? '▾' : '▴'}
        </button>
      </div>
    </div>
  );
}
