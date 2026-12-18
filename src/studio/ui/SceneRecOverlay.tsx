/**
 * SceneRecOverlay.tsx — Overlay viewport untuk rekam langsung di scene:
 * hitung mundur besar, HUD ● REC (durasi, frame film, subjek, Selesai/Batal), dan notifikasi hasil.
 */
import { useEffect, useState } from 'react';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { FPS } from '../scene';

const fmt = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
};

const HINT = 'W A S D jalan · Shift lari · Spasi lompat · E naik/turun kuda atau kabin kereta · Esc lepas mouse';
const HINT_RIDER = 'W A S D arah · Shift tambah kecepatan · Ctrl rem · Spasi lompat · E turun dari kuda · Esc lepas mouse';
const HINT_HORSE = 'W A S D arah · Shift tambah kecepatan · Ctrl rem · Spasi lompat · Esc lepas mouse';
const HINT_TRAIN = 'W gas · S rem / mundur · Spasi rem darurat · Esc lepas mouse';

export function SceneRecOverlay({ session, stage }: { session: RigmoSession; stage: RigmoStage }) {
  const rec = session.sceneRec;
  const [, setTick] = useState(0);
  // HUD diperbarui per frame layar (UI utama di-throttle selama film berjalan)
  useEffect(() => {
    if (!rec) return;
    let raf = 0;
    const loop = () => {
      setTick((t) => (t + 1) % 1e6);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [rec]);
  // notifikasi hasil hilang sendiri setelah 7 detik
  const res = session.sceneRecResult;
  const [, setNow] = useState(0);
  useEffect(() => {
    if (!res) return;
    const left = 7000 - (Date.now() - res.at);
    if (left <= 0) return;
    const t = window.setTimeout(() => setNow(Date.now()), left + 20);
    return () => window.clearTimeout(t);
  }, [res]);
  const showRes = !!res && !rec && Date.now() - res.at < 7000;

  if (!rec && !showRes) return null;

  if (!rec && res) {
    return (
      <div className="pointer-events-none absolute bottom-14 left-1/2 z-40 -translate-x-1/2">
        <div
          data-scene-rec-result={res.ok ? 'ok' : 'none'}
          className={`max-w-[640px] rounded-[6px] border px-3 py-2 text-[12px] shadow-xl ${
            res.ok ? 'border-[#2F6B3A] bg-[#14261A]/95 text-[#CFEFD6]' : 'border-[#444] bg-[#1C1C1C]/95 text-[#D6D6D6]'
          }`}
        >
          {res.text}
        </div>
      </div>
    );
  }
  if (!rec) return null;

  const name = rec.subject.name;
  // aktor sedang di pelana sekarang (bisa turun/naik selama rekam) — label & petunjuk mengikuti keadaan terkini
  const mounted = rec.subject.kind === 'actor' && !!rec.horseId && (rec.phase === 'countdown' || stage.engine.mountCtrl.isActive);
  const hint = rec.subject.kind === 'train' ? HINT_TRAIN : rec.subject.kind === 'horse' ? HINT_HORSE : mounted ? HINT_RIDER : HINT;
  const horseName = mounted ? (session.project.aiStage.horses ?? []).find((h) => h.id === rec.horseId)?.name ?? rec.horseId : null;

  if (rec.phase === 'prep' || rec.phase === 'countdown') {
    const left = rec.phase === 'countdown' ? Math.max(0, (rec.countdownEndsAt - performance.now()) / 1000) : null;
    return (
      <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center">
        <div className="flex flex-col items-center gap-3 rounded-[10px] bg-black/55 px-8 py-6 text-white">
          <div className="text-[12px] uppercase tracking-[0.12em] text-[#FFB4AC]">{rec.phase === 'prep' ? 'Menyiapkan subjek…' : 'Bersiap merekam'}</div>
          <div data-scene-rec-count className="font-mono text-[84px] font-semibold leading-none tabular-nums">
            {left === null ? '…' : Math.ceil(left) || 'GO'}
          </div>
          <div className="text-[13px]">
            {name}
            {horseName ? ` · naik ${horseName}` : ''} · mulai f{rec.startFrame}
            {rec.stopFrame !== null ? ` · berhenti f${rec.stopFrame}` : ''}
          </div>
          <div className="text-[11px] text-[#CFCFCF]">{hint}</div>
          <div className="text-[11px] text-[#9A9A9A]">F9 selesai · Backspace batal</div>
        </div>
      </div>
    );
  }

  const f = session.exactFrame;
  const sec = (f - rec.startFrame) / FPS;
  return (
    <>
      <div className="absolute left-[56px] top-3 z-40 flex items-center gap-2" onPointerDown={(e) => e.stopPropagation()}>
        <div data-scene-rec-hud className="flex h-[30px] items-center gap-2.5 rounded-[6px] border border-[#FF4D4D]/70 bg-[#2A0F0F]/90 px-3 text-[12px] text-white shadow-xl">
          <span className="h-[10px] w-[10px] animate-pulse rounded-full bg-[#FF3B3B]" />
          <span className="font-semibold tracking-wide">REC</span>
          <span className="font-mono tabular-nums">{fmt(Math.max(0, sec))}</span>
          <span className="font-mono tabular-nums text-[#FFC9C3]">f{Math.floor(f)}</span>
          <span className="text-[#FFDCD8]">
            {name}
            {horseName ? ` · naik ${horseName}` : ''}
          </span>
          {rec.stopFrame !== null && <span className="text-[#FFB4AC]">→ f{rec.stopFrame}</span>}
        </div>
        <button
          type="button"
          onClick={() => stage.finishSceneRecording()}
          className="h-[30px] cursor-pointer rounded-[6px] bg-[#D93A30] px-3 text-[12px] font-medium text-white shadow-xl hover:bg-[#E8473C]"
        >
          Selesai (F9)
        </button>
        <button
          type="button"
          onClick={() => stage.cancelSceneRecording()}
          className="h-[30px] cursor-pointer rounded-[6px] bg-[#2B2B2B]/95 px-3 text-[12px] text-[#E0E0E0] shadow-xl hover:bg-[#3A3A3A]"
        >
          Batal (Backspace)
        </button>
      </div>
      <div className="pointer-events-none absolute left-[56px] top-[46px] z-40 rounded-[5px] bg-black/55 px-2.5 py-1 text-[10.5px] text-[#E6E6E6]">{hint}</div>
    </>
  );
}
