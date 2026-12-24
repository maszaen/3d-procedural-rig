/**
 * SceneRecOverlay.tsx — Overlay viewport untuk rekam langsung di scene, bergaya teks viewport Blender
 * (teks putih berbayang tanpa kartu, baris kedua "(frame) … | …"), tombol operator Blender, dan laporan hasil
 * gaya report Blender (ikon info + pesan) di kiri bawah viewport.
 */
import { useEffect, useState, type ReactNode } from 'react';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { FPS } from '../scene';
import { Engine } from '../../sim/engine';
import { contextHint } from '../shortcuts';
import { Btn } from './BlenderWidgets';

const fmt = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
};

const MOUSE = 'Click the ground = walk there · Right-drag = orbit the camera · Esc releases the mouse';
const HINT = `${contextHint('jalan')} · ${MOUSE}`;
const HINT_HORSE = `${contextHint('kuda')} · ${MOUSE}`;
const HINT_TRAIN = `${contextHint('kereta')} · Esc releases the mouse`;

/** Bayangan teks viewport Blender (teks terang di atas scene apa pun). */
const SHADOW = { textShadow: '0 1px 1px rgba(0,0,0,0.95), 0 0 3px rgba(0,0,0,0.8)' } as const;

/** Angka hitung mundur di tengah gambar, sama untuk merekam gerak dan menerbangkan drone. */
function Countdown({ head, left, children }: { head: string; left: number | null; children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center text-[#F2F2F2]" style={SHADOW}>
      <div className="text-[11px] text-[#E6E6E6]">{head}</div>
      <div data-scene-rec-count className="mt-[2px] text-[72px] font-medium leading-none tabular-nums">{left === null ? '…' : Math.ceil(left) || '0'}</div>
      {children}
    </div>
  );
}

export function SceneRecOverlay({ session, stage, left = 12 }: { session: RigmoSession; stage: RigmoStage; left?: number }) {
  const rec = session.sceneRec, flight = session.drone.flight?.phase === 'countdown' ? session.drone.flight : null, busy = rec ?? flight;
  const [, setTick] = useState(0);
  // HUD diperbarui per frame layar (UI utama di-throttle selama film berjalan)
  useEffect(() => {
    if (!busy) return;
    let raf = 0;
    const loop = () => {
      setTick((t) => (t + 1) % 1e6);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [busy]);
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
  const showRes = !!res && !rec && !session.drone.flight && Date.now() - res.at < 7000;

  if (flight) {
    return (
      <Countdown head={flight.joins ? 'The flight continues in' : 'Recording starts in'} left={Math.max(0, (flight.countdownEndsAt - performance.now()) / 1000)}>
        <div className="mt-[8px] text-[12px]">
          ({flight.f0}) {session.cameras.find((c) => c.id === flight.cameraId)?.name}
          {session.drone.habits.rate !== 1 && ` · film at ${session.drone.habits.rate === 0.5 ? 'half' : 'quarter'} speed`}
        </div>
        <div className="mt-[4px] text-[11px]">{flight.joins ? 'Get your hands ready, it is already moving' : 'You can already move'} · Esc cancels</div>
      </Countdown>
    );
  }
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
  const hint = rec.subject.kind === 'train' ? HINT_TRAIN : rec.subject.kind === 'horse' ? HINT_HORSE : mounted ? HINT_HORSE : HINT;
  const horseName = mounted ? (session.project.aiStage.horses ?? []).find((h) => h.id === rec.horseId)?.name ?? rec.horseId : null;
  const who = `${name}${horseName ? ` | riding ${horseName}` : ''}`;
  // tempomat rekam: kecepatan awal yang masih ditahan
  const cr = stage.engine.recCruise;
  const cruiseSp = cr ? (cr.horse ? Engine.horseSpeedForPace(stage.engine.horsePaceProgress) : cr.speed) : 0;
  const cruise = cr ? `Holding ${cruiseSp.toFixed(1)} m/s · W, S or Q to take over` : null;

  if (rec.phase === 'prep' || rec.phase === 'countdown') {
    const leftSec = rec.phase === 'countdown' ? Math.max(0, (rec.countdownEndsAt - performance.now()) / 1000) : null;
    return (
      <Countdown head={rec.phase === 'prep' ? 'Preparing the subject…' : 'Recording starts in'} left={leftSec}>
        <div className="mt-[8px] text-[12px]">
          ({rec.startFrame}) {who}
          {rec.stopFrame !== null ? ` · stops at f${rec.stopFrame}` : ''}
        </div>
        <div className="mt-[4px] text-[11px] text-[#CFCFCF]">{hint}</div>
        {cruise && <div className="mt-[2px] text-[11px] text-[#CFCFCF]">{cruise}</div>}
        <div className="mt-[2px] text-[11px] text-[#CFCFCF]">F9 finish · Backspace cancel</div>
      </Countdown>
    );
  }

  const f = session.exactFrame;
  const sec = (f - rec.startFrame) / FPS;
  return (
    <div className="absolute top-[10px] z-40 flex flex-col gap-[2px]" style={{ left }} onPointerDown={(e) => e.stopPropagation()}>
      <div data-scene-rec-hud className="pointer-events-none flex flex-col text-[11px] leading-[16px] text-[#E6E6E6]" style={SHADOW}>
        <div className="flex items-center gap-[6px]">
          <span className="h-[8px] w-[8px] rounded-full bg-[#E5484D]" />
          <span>Record in Scene</span>
          <span className="tabular-nums">{fmt(Math.max(0, sec))}</span>
          {rec.stopFrame !== null && <span className="text-[#CFCFCF]">→ f{rec.stopFrame}</span>}
        </div>
        <div>
          <span className="tabular-nums">({Math.floor(f)})</span> {who}
        </div>
        {cruise && <div data-scene-rec-cruise>{cruise}</div>}
      </div>
      <div className="mt-[4px] flex items-center gap-[4px]">
        <Btn active onClick={() => stage.finishSceneRecording()} title="Finish recording: the take is placed at the first frame (F9)">
          Finish (F9)
        </Btn>
        <Btn onClick={() => stage.cancelSceneRecording()} title="Cancel: nothing in the project changes (Backspace)">
          Cancel (Backspace)
        </Btn>
      </div>
      <div className="pointer-events-none mt-[2px] text-[11px] text-[#CFCFCF]" style={SHADOW}>
        {hint}
      </div>
    </div>
  );
}
