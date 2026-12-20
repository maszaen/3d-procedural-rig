/**
 * SceneRecOverlay.tsx — Overlay viewport untuk rekam langsung di scene, bergaya teks viewport Blender
 * (teks putih berbayang tanpa kartu, baris kedua "(frame) … | …"), tombol operator Blender, dan laporan hasil
 * gaya report Blender (ikon info + pesan) di kiri bawah viewport.
 */
import { useEffect, useState } from 'react';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { FPS } from '../scene';
import { Engine } from '../../sim/engine';
import { Btn } from './BlenderWidgets';

const fmt = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
};

const HINT = 'W A S D jalan · Shift lari · Spasi lompat · E naik/turun kuda atau kabin kereta · Klik lantai = jalan ke situ · Klik kanan = putar kamera · Esc lepas mouse';
const HINT_RIDER = 'W A S D arah · Shift tambah kecepatan · Ctrl rem · Spasi lompat · E turun dari kuda · Klik lantai = ke situ · Klik kanan = putar kamera · Esc lepas mouse';
const HINT_HORSE = 'W A S D arah · Shift tambah kecepatan · Ctrl rem · Spasi lompat · Klik lantai = ke situ · Klik kanan = putar kamera · Esc lepas mouse';
const HINT_TRAIN = 'W gas · S rem / mundur · C tempomat (kecepatan tetap) · Spasi rem darurat · Esc lepas mouse';

/** Bayangan teks viewport Blender (teks terang di atas scene apa pun). */
const SHADOW = { textShadow: '0 1px 1px rgba(0,0,0,0.95), 0 0 3px rgba(0,0,0,0.8)' } as const;

export function SceneRecOverlay({ session, stage, left = 12 }: { session: RigmoSession; stage: RigmoStage; left?: number }) {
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
  // laporan hasil hilang sendiri setelah 7 detik
  const res = session.sceneRecResult;
  const [, setNow] = useState(0);
  useEffect(() => {
    if (!res) return;
    const leftMs = 7000 - (Date.now() - res.at);
    if (leftMs <= 0) return;
    const t = window.setTimeout(() => setNow(Date.now()), leftMs + 20);
    return () => window.clearTimeout(t);
  }, [res]);
  const showRes = !!res && !rec && Date.now() - res.at < 7000;

  if (!rec && !showRes) return null;

  if (!rec && res) {
    return (
      <div className="pointer-events-none absolute bottom-[10px] left-[10px] z-40">
        <div
          data-scene-rec-result={res.ok ? 'ok' : 'none'}
          className="flex h-[22px] max-w-[680px] items-center gap-[6px] rounded-[4px] bg-[#181818]/90 pl-[6px] pr-[8px] text-[11px] text-[#E6E6E6]"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="shrink-0">
            <circle cx="7" cy="7" r="6" fill={res.ok ? '#4772B3' : '#6A6A6A'} />
            <path d="M7 6.2V10M7 4.1V4.3" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          <span className="truncate">{res.text}</span>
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
  const who = `${name}${horseName ? ` | naik ${horseName}` : ''}`;
  // tempomat rekam: kecepatan awal yang masih ditahan
  const cr = stage.engine.recCruise;
  const cruiseSp = cr ? (cr.horse ? Engine.horseSpeedForPace(stage.engine.horsePaceProgress) : cr.speed) : 0;
  const cruise = cr ? `Tempomat ${cruiseSp.toFixed(1)} m/s ditahan · W, S, atau Ctrl untuk ambil alih` : null;

  if (rec.phase === 'prep' || rec.phase === 'countdown') {
    const leftSec = rec.phase === 'countdown' ? Math.max(0, (rec.countdownEndsAt - performance.now()) / 1000) : null;
    return (
      <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center text-[#F2F2F2]" style={SHADOW}>
        <div className="text-[11px] text-[#E6E6E6]">{rec.phase === 'prep' ? 'Menyiapkan subjek…' : 'Rekam dimulai dalam'}</div>
        <div data-scene-rec-count className="mt-[2px] text-[72px] font-medium leading-none tabular-nums">
          {leftSec === null ? '…' : Math.ceil(leftSec) || '0'}
        </div>
        <div className="mt-[8px] text-[12px]">
          ({rec.startFrame}) {who}
          {rec.stopFrame !== null ? ` · berhenti f${rec.stopFrame}` : ''}
        </div>
        <div className="mt-[4px] text-[11px] text-[#CFCFCF]">{hint}</div>
        {cruise && <div className="mt-[2px] text-[11px] text-[#CFCFCF]">{cruise}</div>}
        <div className="mt-[2px] text-[11px] text-[#CFCFCF]">F9 selesai · Backspace batal</div>
      </div>
    );
  }

  const f = session.exactFrame;
  const sec = (f - rec.startFrame) / FPS;
  return (
    <div className="absolute top-[10px] z-40 flex flex-col gap-[2px]" style={{ left }} onPointerDown={(e) => e.stopPropagation()}>
      <div data-scene-rec-hud className="pointer-events-none flex flex-col text-[11px] leading-[16px] text-[#E6E6E6]" style={SHADOW}>
        <div className="flex items-center gap-[6px]">
          <span className="h-[8px] w-[8px] rounded-full bg-[#E5484D]" />
          <span>Rekam di Scene</span>
          <span className="tabular-nums">{fmt(Math.max(0, sec))}</span>
          {rec.stopFrame !== null && <span className="text-[#CFCFCF]">→ f{rec.stopFrame}</span>}
        </div>
        <div>
          <span className="tabular-nums">({Math.floor(f)})</span> {who}
        </div>
        {cruise && <div data-scene-rec-cruise>{cruise}</div>}
      </div>
      <div className="mt-[4px] flex items-center gap-[4px]">
        <Btn active onClick={() => stage.finishSceneRecording()} title="Selesai merekam: take terpasang di frame mulai (F9)">
          Selesai (F9)
        </Btn>
        <Btn onClick={() => stage.cancelSceneRecording()} title="Batal: tidak ada yang berubah di proyek (Backspace)">
          Batal (Backspace)
        </Btn>
      </div>
      <div className="pointer-events-none mt-[2px] text-[11px] text-[#CFCFCF]" style={SHADOW}>
        {hint}
      </div>
    </div>
  );
}
