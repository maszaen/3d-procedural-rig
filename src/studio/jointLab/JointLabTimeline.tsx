/**
 * JointLabTimeline.tsx — Timeline Scrub & Slow-Mo Presisi bergaya autentik Blender 4.2.
 * Seragam dengan `CameraTimeline`: header `#2D2D2D` dengan dropdown (`Speed ▾`, `Playback ▾`),
 * tombol transport SVG native di tengah, timecode `#212121` di kanan, & ruler `#1D1D1D` + jarum `#4772B3`.
 */
import { Dropdown } from '../ui/Popup';
import { useMemo, useRef, useSyncExternalStore } from 'react';
import type { Terrain } from '../../sim/terrain';
import {
  IconDopeSheet,
  IconJumpStart,
  IconPause,
  IconPlay,
  IconStepNext,
  IconStepPrev,
} from '../ui/BlenderIcons';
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
    const onMove = (ev: PointerEvent) => seekFromClientX(ev.clientX);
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
    <section className="flex h-[74px] shrink-0 select-none flex-col border-t-[2px] border-[#111111] bg-[#1D1D1D] text-[11px] text-[#E6E6E6]">
      {/* 1. BLENDER HEADER BAR (`28px`, `#2D2D2D`) */}
      <div className="flex h-[28px] shrink-0 items-center justify-between border-b border-[#161616] bg-[#2D2D2D] px-2">
        {/* Kiri: Speed Dropdown & Playback Dropdown */}
        <div onPointerDown={(e) => e.stopPropagation()} className="flex items-center gap-1">
          <span className="mr-0.5 flex h-[20px] w-[22px] items-center justify-center rounded-[3px] bg-[#3D3D3D] text-[#E6E6E6]">
            <IconDopeSheet width={12} height={12} />
          </span>

          <Dropdown
            label={`Speed: ${store.playbackRate.toFixed(2)}×`}
            width={170}
            items={() => SLOWMO_PRESETS.map((sp) => ({ label: `${sp.toFixed(2)}× ${sp === 1 ? '(Real-Time)' : 'Slow-Mo'}`, on: Math.abs(store.playbackRate - sp) < 0.008, run: () => store.setPlaybackRate(sp) }))}
          />

          <Dropdown
            look="bare"
            label="Playback"
            width={185}
            items={() => [
              { label: 'Loop Playback', on: store.loop, run: () => store.setLoop(!store.loop) },
              { label: 'Focus Character', meta: 'F', run: onFocusCharacter },
              '-',
              { label: 'Extend Duration +1.0s', run: () => store.extendDurationSec(1) },
              { label: 'Extend Duration +2.0s', run: () => store.extendDurationSec(2) },
            ]}
          />
        </div>

        {/* Tengah: Transport Controls SVG Native Blender */}
        <div className="flex items-center gap-[1px] overflow-hidden rounded-[3px] bg-[#1A1A1A]">
          <button
            type="button"
            title="Restart Case (R)"
            onClick={() => store.restartCase(terrain)}
            className="flex h-[20px] w-[24px] cursor-pointer items-center justify-center bg-[#424242] text-[#D9D9D9] hover:bg-[#565656]"
          >
            <IconJumpStart width={12} height={12} />
          </button>
          <button
            type="button"
            title="Step -0.02s (Left Arrow)"
            onClick={() => store.stepTime(-0.02, terrain)}
            className="flex h-[20px] w-[24px] cursor-pointer items-center justify-center bg-[#424242] text-[#D9D9D9] hover:bg-[#565656]"
          >
            <IconStepPrev width={12} height={12} />
          </button>
          <button
            type="button"
            title="Play / Pause (Space)"
            onClick={() => store.togglePlay(terrain)}
            className={`flex h-[20px] w-[30px] cursor-pointer items-center justify-center ${
              store.playing
                ? 'bg-[#4772B3] text-white'
                : 'bg-[#424242] text-white hover:bg-[#565656]'
            }`}
          >
            {store.playing ? <IconPause width={12} height={12} /> : <IconPlay width={12} height={12} />}
          </button>
          <button
            type="button"
            title="Step +0.02s (Right Arrow)"
            onClick={() => store.stepTime(0.02, terrain)}
            className="flex h-[20px] w-[24px] cursor-pointer items-center justify-center bg-[#424242] text-[#D9D9D9] hover:bg-[#565656]"
          >
            <IconStepNext width={12} height={12} />
          </button>
        </div>

        {/* Kanan: Timecode Readout */}
        <div className="flex h-[20px] items-center gap-1.5 rounded-[3px] bg-[#212121] px-2 font-mono text-[11px] tabular-nums text-[#EAEAEA]">
          <span>{cur.toFixed(2)}s</span>
          <span className="text-[#606060]">|</span>
          <span className="text-[#9E9E9E]">{dur.toFixed(1)}s</span>
          <span className="text-[#606060]">|</span>
          <span className="text-[#858585]">t:{tickNum}</span>
        </div>
      </div>

      {/* 2. BLENDER SCRUB RULER (`#1D1D1D`) */}
      <div
        ref={barRef}
        onPointerDown={onScrubStart}
        className="relative flex flex-1 cursor-ew-resize items-center overflow-hidden bg-[#1D1D1D]"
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
                  major ? 'h-full bg-[#2E2E2E]' : 'mt-[24px] h-[20px] bg-[#252525]'
                }`}
              />
              {major && sec < dur - 0.15 && (
                <span className="absolute left-1 top-1 font-mono text-[9.5px] text-[#7E7E7E]">
                  {sec.toFixed(1)}s
                </span>
              )}
            </div>
          );
        })}

        {/* Progress Fill Halus */}
        <div className="pointer-events-none relative mx-0 h-[4px] w-full bg-[#2A2A2A]">
          <div style={{ width: `${pct}%` }} className="h-full bg-[#4772B3]" />
        </div>

        {/* Playhead Blender (`#4772B3`) */}
        <div
          style={{ left: `${pct}%` }}
          className="pointer-events-none absolute bottom-0 top-0 z-10 w-[1.5px] -translate-x-1/2 bg-[#4772B3]"
        >
          <div className="absolute top-0 left-1/2 -translate-x-1/2 rounded-b-[3px] bg-[#4772B3] px-1.5 py-[1px] font-mono text-[9px] text-white">
            {cur.toFixed(2)}
          </div>
        </div>
      </div>
    </section>
  );
}
