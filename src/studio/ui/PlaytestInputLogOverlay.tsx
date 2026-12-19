/**
 * PlaytestInputLogOverlay.tsx — Perekam Input Keyboard Terbatas (Opt-In, Harus Klik Aktifkan / F8 Dulu!)
 *
 * Fitur:
 *  - Default MATI (0% overhead saat tidak dipakai).
 *  - Begitu diaktifkan: merekam setiap `KEYDOWN` & `KEYUP` (`W`, `A`, `S`, `D`, `Shift`, `Space`, Arrow)
 *    lengkap dengan timestamp milidetik (`+00.000s` & jam `HH:MM:SS.mmm`), durasi tahan (`ms`),
 *    kombinasi tombol aktif, serta snapshot `speed`, `heading`, `bank°`, dan `turnRate°/s`.
 *  - Buffer terbatas otomatis maksimal 60 baris terakhir (anti-lag), tampil jelas untuk rekaman layar & bisa di-copy.
 */
import { useEffect, useState } from 'react';
import type { Engine, PlaytestInputLogEntry } from '../../sim/engine';

const KEY_CAPS = ['Shift', 'W', 'A', 'S', 'D', 'Space'] as const;

export function PlaytestInputLogOverlay({ engine }: { engine: Engine }) {
  const [enabled, setEnabled] = useState(() => engine.inputLogEnabled);
  const [entries, setEntries] = useState<PlaytestInputLogEntry[]>(() => [...engine.inputLogs]);
  const [held, setHeld] = useState<string[]>(() => engine.getHeldKeyLabels());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const sync = () => {
      setEnabled(engine.inputLogEnabled);
      setEntries([...engine.inputLogs]);
      setHeld(engine.getHeldKeyLabels());
    };
    sync();
    return engine.subscribeInputLog(sync);
  }, [engine]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(engine.formatInputLogsText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Abaikan
    }
  };

  if (!enabled) {
    return (
      <div className="pointer-events-auto absolute bottom-11 left-3 z-20 select-none">
        <button
          type="button"
          onClick={() => engine.setInputLogEnabled(true)}
          title="Klik untuk mengaktifkan rekaman Key Down / Key Up beserta timestamp (Shortcut: F8)"
          className="flex items-center gap-1.5 rounded-[4px] border border-[#3E3E3E] bg-[#1C1C1C]/90 px-2.5 py-1 text-[11px] font-medium text-[#E0E0E0] shadow-md hover:border-[#57B87B] hover:bg-[#282828]"
        >
          <span className="h-2 w-2 rounded-full bg-[#777777]" />
          <span>Aktifkan Input Log</span>
          <span className="font-mono text-[10px] text-[#9A9A9A]">[F8]</span>
        </button>
      </div>
    );
  }

  const visibleRows = entries.slice(-12);

  return (
    <div className="pointer-events-auto absolute bottom-11 left-3 z-20 flex w-[430px] max-w-[calc(100%-24px)] flex-col rounded-[5px] border border-[#3B3B3B] bg-[#141414]/92 text-[11px] text-[#E8E8E8] shadow-xl backdrop-blur-[2px] select-none">
      {/* Header Kontrol */}
      <div className="flex items-center justify-between border-b border-[#2A2A2A] bg-[#1F1F1F]/95 px-2.5 py-1">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#EF4444]" />
          <span className="font-semibold text-[#F3F4F6]">REC Input Log</span>
          <span className="font-mono text-[10px] text-[#9CA3AF]">({entries.length}/60 maks)</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => engine.clearInputLogs()}
            className="cursor-pointer rounded-[3px] bg-[#333333] px-1.5 py-0.5 text-[10px] text-[#D1D5DB] hover:bg-[#444444]"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="cursor-pointer rounded-[3px] bg-[#334D80] px-1.5 py-0.5 text-[10px] text-white hover:bg-[#4262A1]"
          >
            {copied ? 'Tersalin!' : 'Copy Log'}
          </button>
          <button
            type="button"
            onClick={() => engine.setInputLogEnabled(false)}
            title="Matikan perekam input (Shortcut: F8)"
            className="cursor-pointer rounded-[3px] bg-[#5C2B2B] px-1.5 py-0.5 text-[10px] text-[#FCA5A5] hover:bg-[#7A3737]"
          >
            Matikan [F8]
          </button>
        </div>
      </div>

      {/* Indikator Tombol Ditahan Saat Ini (Real-Time 0ms untuk Screen Record) */}
      <div className="flex items-center justify-between border-b border-[#252525] bg-[#191919] px-2.5 py-1">
        <div className="flex items-center gap-1">
          <span className="mr-1 text-[10px] text-[#9CA3AF]">Held:</span>
          {KEY_CAPS.map((cap) => {
            const isDown = held.includes(cap);
            return (
              <span
                key={cap}
                className={`rounded-[3px] border px-1.5 py-0.5 font-mono text-[10px] font-bold transition-none ${
                  isDown
                    ? 'border-[#34D399] bg-[#065F46] text-[#A7F3D0]'
                    : 'border-[#2E2E2E] bg-[#222222] text-[#6B7280]'
                }`}
              >
                {cap}
              </span>
            );
          })}
        </div>
        <span className="font-mono text-[10px] text-[#9CA3AF]">[Esc]=Kursor</span>
      </div>

      {/* Daftar 12 Event Terbaru (Timestamp + DOWN/UP + Durasi Hold + Held Combo + Speed/Bank) */}
      <div className="flex max-h-[212px] flex-col gap-0.5 overflow-y-auto px-2 py-1.5 font-mono text-[10px] leading-[15px]">
        {visibleRows.length === 0 ? (
          <div className="py-2 text-center text-[#8A8A8A]">
            Siap merekam, tekan W / A / S / D / Shift / Space...
          </div>
        ) : (
          visibleRows.map((e) => {
            const isDown = e.action === 'DOWN';
            const heldStr = e.heldNow.length ? e.heldNow.join('+') : '-';
            return (
              <div
                key={e.id}
                className="flex items-center justify-between gap-1.5 rounded-[2px] bg-[#1D1D1D]/90 px-1.5 py-0.5"
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-[#9CA3AF]">+{e.relSec.toFixed(3)}s</span>
                  <span className="text-[#6B7280]">{e.clock}</span>
                  <span
                    className={`w-[42px] font-bold ${
                      isDown ? 'text-[#34D399]' : 'text-[#FBBF24]'
                    }`}
                  >
                    {isDown ? '▼DOWN' : '▲UP'}
                  </span>
                  <span className="w-[36px] font-bold text-white">{e.keyLabel}</span>
                  <span className="w-[52px] text-[#FCD34D]">
                    {!isDown && e.holdMs !== null ? `${e.holdMs}ms` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-right">
                  <span className="text-[#93C5FD]">[{heldStr}]</span>
                  <span className="text-[#D1D5DB]">
                    {e.speed.toFixed(1)}m/s b:{e.bankDeg >= 0 ? '+' : ''}
                    {e.bankDeg.toFixed(0)}°
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
