/**
 * JointLabTimeline.tsx — Slim Duration Seek Timeline + Kontrol Slow-Motion Presisi (`0.05x`, `0.1x`, `0.2x`, `0.5x`, `1.0x`).
 *
 * Ringan & Bebas Lag 100%:
 *   • Hanya menampilkan bar durasi waktu (`0.00s` s/d `Durasi`) dengan penanda per `0.5s` sehingga bisa di-seek
 *     maju/mundur secara instan untuk mengecek detail gerakan di detik mana pun.
 *   • Tombol cepat `0.1x` Slow-Mo langsung di tengah bar + tombol step mikro `-0.02s` / `+0.02s` (`←` / `→`).
 */
import { useMemo, useRef, useSyncExternalStore } from 'react';
import type { Terrain } from '../../sim/terrain';
import type { JointLabStore } from './jointLabCases';

interface Props {
  store: JointLabStore;
  terrain: Terrain;
  onFocusCharacter: () => void;
}

const SLOWMO_PRESETS = [0.05, 0.1, 0.2, 0.35, 0.5, 1.0] as const;

export function JointLabTimeline({ store, terrain, onFocusCharacter }: Props) {
  useSyncExternalStore(store.subscribe, () => store.getSnapshotKey());

  const barRef = useRef<HTMLDivElement | null>(null);
  const dur = store.durationSec;
  const cur = store.currentTimeSec;
  const pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;
  const tickNum = Math.round(cur * 120);

  const ticks = useMemo(() => {
    const step = dur <= 6 ? 0.5 : 1.0;
    const out: Array<{ sec: number; major: boolean }> = [];
    for (let s = 0; s <= dur + 1e-4; s = +(s + step).toFixed(2)) {
      out.push({ sec: s, major: Math.abs(s - Math.round(s)) < 1e-3 });
    }
    return out;
  }, [dur]);

  const seekFromClientX = (clientX: number) => {
    const el = barRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const u = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    store.seekToTime(u * dur, terrain);
  };

  const onScrubStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const wasPlaying = store.playing;
    store.setPlaying(false);
    seekFromClientX(e.clientX);
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const onMove = (ev: PointerEvent) => {
      seekFromClientX(ev.clientX);
    };
    const onUp = (ev: PointerEvent) => {
      if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      if (wasPlaying) store.setPlaying(true);
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
  };

  return (
    <section className="flex h-[84px] shrink-0 select-none flex-col justify-between border-t border-[#111] bg-[#1F1F1F] px-3 py-2 text-[11px] text-[#E5E5E5]">
      {/* BARIS ATAS: TRANSPORT + SLOW-MO 0.1x + WAKTU PRESISI + EXTEND DURASI */}
      <div className="flex items-center justify-between gap-2">
        {/* Kiri: Play / Pause / Restart / Step Mikro */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => store.restartCase(terrain)}
            title="Ulangi dari Detik 0.00s [Shortcut: R]"
            className="h-[24px] cursor-pointer rounded-[3px] bg-[#333] px-2 font-medium text-[#E5E5E5] hover:bg-[#444]"
          >
            ⟲ Ulang
          </button>

          <button
            type="button"
            onClick={() => store.stepTime(-0.02, terrain)}
            title="Mundur 0.02 detik (Panah Kiri)"
            className="h-[24px] cursor-pointer rounded-[3px] bg-[#333] px-2 font-mono text-[10.5px] hover:bg-[#444]"
          >
            -0.02s
          </button>

          <button
            type="button"
            onClick={() => store.togglePlay(terrain)}
            title="Play / Pause [Space]"
            className={`h-[24px] min-w-[78px] cursor-pointer rounded-[3px] px-3 font-semibold text-white ${
              store.playing ? 'bg-[#D97706] hover:bg-[#F59E0B]' : 'bg-[#2563EB] hover:bg-[#3B82F6]'
            }`}
          >
            {store.playing ? '⏸ Pause' : '▶ Play'}
          </button>

          <button
            type="button"
            onClick={() => store.stepTime(0.02, terrain)}
            title="Maju 0.02 detik (Panah Kanan)"
            className="h-[24px] cursor-pointer rounded-[3px] bg-[#333] px-2 font-mono text-[10.5px] hover:bg-[#444]"
          >
            +0.02s
          </button>

          <button
            type="button"
            onClick={() => store.setLoop(!store.loop)}
            className={`h-[24px] cursor-pointer rounded-[3px] px-2 text-[10.5px] font-medium ${
              store.loop ? 'bg-[#3B5998] text-white' : 'bg-[#2C2C2C] text-[#9CA3AF] hover:text-white'
            }`}
          >
            Loop
          </button>

          <div className="ml-1 flex h-[24px] items-center rounded-[3px] border border-[#383838] bg-[#141414] px-2.5 font-mono text-[11.5px]">
            <span className="font-bold text-[#FBBF24]">{cur.toFixed(2)}s</span>
            <span className="mx-1 text-[#666]">/</span>
            <span className="text-[#BDBDBD]">{dur.toFixed(2)}s</span>
            <span className="ml-2 text-[10px] text-[#7A7A7A]">(tick {tickNum})</span>
          </div>
        </div>

        {/* Tengah: Kontrol SLOW-MOTION (0.05x / 0.1x / 0.2x / 0.35x / 0.5x / 1.0x) */}
        <div className="flex items-center gap-1 rounded-[4px] border border-[#383838] bg-[#161616] px-2 py-0.5">
          <span className="mr-1 text-[10.5px] font-semibold text-[#93C5FD]">SLOW-MO:</span>
          {SLOWMO_PRESETS.map((sp) => {
            const active = Math.abs(store.playbackRate - sp) < 0.008;
            const isPointOne = sp === 0.1;
            return (
              <button
                key={sp}
                type="button"
                onClick={() => store.setPlaybackRate(sp)}
                className={`h-[20px] cursor-pointer rounded-[3px] px-2 font-mono text-[10.5px] transition-colors ${
                  active
                    ? 'bg-[#2563EB] font-bold text-white ring-1 ring-[#93C5FD]'
                    : isPointOne
                      ? 'bg-[#2E2514] font-semibold text-[#FCD34D] hover:bg-[#45361B]'
                      : 'bg-[#282828] text-[#CFCFCF] hover:bg-[#383838]'
                }`}
              >
                {sp}x
              </button>
            );
          })}
          <input
            type="range"
            min={0.02}
            max={1.5}
            step={0.01}
            value={store.playbackRate}
            onChange={(e) => store.setPlaybackRate(Number(e.target.value))}
            title="Slider Halus Kecepatan Simulasi (0.02x s/d 1.50x)"
            className="ml-1.5 w-[78px] cursor-pointer accent-[#3B82F6]"
          />
          <span className="w-[40px] text-right font-mono text-[10.5px] font-bold text-[#60A5FA]">
            {store.playbackRate.toFixed(2)}x
          </span>
        </div>

        {/* Kanan: Perpanjang Durasi & Fokus Kamera */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => store.extendDurationSec(1.0)}
            title="Tambah durasi +1 detik"
            className="h-[24px] cursor-pointer rounded-[3px] bg-[#334155] px-2 text-[10.5px] font-medium text-white hover:bg-[#475569]"
          >
            +1s Durasi
          </button>
          <button
            type="button"
            onClick={() => store.extendDurationSec(2.0)}
            title="Tambah durasi +2 detik"
            className="h-[24px] cursor-pointer rounded-[3px] bg-[#334155] px-2 text-[10.5px] font-medium text-white hover:bg-[#475569]"
          >
            +2s
          </button>
          <button
            type="button"
            onClick={onFocusCharacter}
            title="Fokuskan Kamera ke Karakter [F]"
            className="h-[24px] cursor-pointer rounded-[3px] bg-[#383838] px-2.5 text-[10.5px] text-white hover:bg-[#4B5563]"
          >
            Fokus [F]
          </button>
        </div>
      </div>

      {/* BARIS BAWAH: SEEK SCRUBBER BAR MURNI (KLIK / DRAG BEBAS TANPA LAG) */}
      <div
        ref={barRef}
        onPointerDown={onScrubStart}
        className="relative flex h-[34px] w-full cursor-ew-resize items-center rounded-[4px] border border-[#323232] bg-[#141414] px-0"
      >
        {/* Garis Penanda Detik */}
        {ticks.map(({ sec, major }) => {
          const leftPct = dur > 0 ? (sec / dur) * 100 : 0;
          return (
            <div
              key={sec}
              style={{ left: `${leftPct}%` }}
              className="pointer-events-none absolute bottom-0 top-0"
            >
              <div
                className={`w-[1px] ${
                  major ? 'h-full bg-[#3A3A3A]' : 'mt-[18px] h-[15px] bg-[#292929]'
                }`}
              />
              {major && sec < dur - 0.15 && (
                <span className="absolute left-1 top-0.5 font-mono text-[9.5px] text-[#8A8A8A]">
                  {sec.toFixed(1)}s
                </span>
              )}
            </div>
          );
        })}

        {/* Track Bar Tengah */}
        <div className="pointer-events-none relative mx-0 h-[8px] w-full overflow-hidden bg-[#242424]">
          <div
            style={{ width: `${pct}%` }}
            className="h-full bg-gradient-to-r from-[#2563EB] to-[#38BDF8]"
          />
        </div>

        {/* Jarum Playhead Seek */}
        <div
          style={{ left: `${pct}%` }}
          className="pointer-events-none absolute bottom-0 top-0 z-10 w-[2px] -translate-x-1/2 bg-[#F59E0B]"
        >
          <div className="absolute -top-1 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-white bg-[#F59E0B] shadow" />
        </div>
      </div>
    </section>
  );
}
