/** Baris bawah: tombol yang berlaku saat ini (dari daftar pintasan) dan ringkasan scene. */
import { useEffect, useRef } from 'react';
import type { Engine } from '../../sim/engine';
import type { RigmoSession } from '../rigmoSession';
import { keyLabel, SHORTCUT_IDS, SHORTCUTS, type KeyContext } from '../shortcuts';
import { Key } from './ShortcutHelp';

/** Angka FPS menulis dirinya sendiri, tanpa menggambar ulang seluruh aplikasi. */
function Fps({ engine }: { engine: Engine }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const id = window.setInterval(() => {
      if (ref.current) ref.current.textContent = `${Math.round(engine.getTelemetry().fps)} FPS`;
    }, 500);
    return () => window.clearInterval(id);
  }, [engine]);
  return <span ref={ref}>-- FPS</span>;
}

export function StatusBar({ session, engine, contexts, onHelp }: { session: RigmoSession; engine: Engine; contexts: KeyContext[]; onHelp: () => void }) {
  const ids = [...contexts, 'umum' as const].flatMap((c) => SHORTCUT_IDS.filter((id) => SHORTCUTS[id].bar && SHORTCUTS[id].in.includes(c)));
  return (
    <footer className="flex h-[22px] shrink-0 items-center justify-between gap-4 border-t border-[#111111] bg-[#181818] px-3 text-[10.5px] text-[#9E9E9E]">
      {/* Yang tidak muat turun ke baris yang tidak terlihat, jadi tidak pernah terpotong di tengah kata. */}
      <button type="button" onClick={onHelp} title="Show all shortcuts (F1)" className="flex h-[18px] min-w-0 flex-1 cursor-pointer flex-wrap items-center gap-x-[14px] overflow-hidden text-left hover:text-[#CFCFCF]">
        {[...new Set(ids)].map((id) => (
          <span key={id} className="flex h-[18px] shrink-0 items-center gap-[4px]">
            {(SHORTCUTS[id].hold ? keyLabel(id).split(' ') : [keyLabel(id)]).map((k) => <Key key={k} k={k} />)}
            {SHORTCUTS[id].label.replace(/ \(.*\)/, '')}
          </span>
        ))}
      </button>
      <div className="flex shrink-0 items-center gap-3 text-[10px] tabular-nums text-[#8E8E8E]">
        <span>{session.map.name}</span>
        <span>{session.cameras.length} {session.cameras.length === 1 ? 'camera' : 'cameras'}</span>
        <span>{session.project.aiStage.actors.length} cast</span>
        <Fps engine={engine} />
      </div>
    </footer>
  );
}
