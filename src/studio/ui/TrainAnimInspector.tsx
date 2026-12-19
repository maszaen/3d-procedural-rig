/**
 * TrainAnimInspector.tsx — Panel Animasi untuk kereta No. 27 (track `__train`).
 *
 *  • Kanal tunggal "jarak di rel" (m sepanjang rute, absolut). Tanpa key = gerak bawaan (jadwal / film set).
 *  • Satu key = kereta parkir di titik itu sepanjang film. Dua key atau lebih = berjalan dari titik ke titik
 *    (Ease In-Out = berangkat & berhenti halus, Ease Out = datang lalu melambat masuk stasiun).
 *  • Slider rute (seluruh jalur + tanda stasiun), slider geser halus ±50 m, dan lompat ke stasiun.
 */
import { useRef, useState } from 'react';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { TRAIN_CH, TRAIN_ID, trainKeyedS, type AnimInterp } from '../anim/animRig';
import { trainFilm } from '../../sim/train';
import { ROUTE_LENGTH, STOPS } from '../../sim/railway';
import { FPS } from '../scene';
import { BlenderScrub, BlenderSection, Btn, InfoLabel } from './BlenderWidgets';
import { InterpRow } from './AnimInspector';
import { IconClose, IconFocus, IconKey, IconTrain } from './BlenderIcons';

const iconBtn = 'flex h-[24px] w-[26px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#CFCFCF] hover:bg-[#3E3E3E] hover:text-white';

const STATION_NAMES = [...new Set(STOPS.map(([n]) => n))];
const wrap = (s: number) => ((s % ROUTE_LENGTH) + ROUTE_LENGTH) % ROUTE_LENGTH;
const fmtDist = (m: number) => (Math.abs(m) >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m.toFixed(1)} m`);

export function TrainAnimInspector({ session, stage }: { session: RigmoSession; stage: RigmoStage }) {
  const [anchor, setAnchor] = useState<number | null>(null);
  const routeRef = useRef<HTMLDivElement | null>(null);
  const f = session.frame;
  const tr = session.animTrack(TRAIN_ID);
  const keys = (tr?.ch[TRAIN_CH] ?? []).filter((k) => !k.pin);
  const cur = session.animValues(TRAIN_ID)[TRAIN_CH] ?? 0;
  const set = (s: number, history = false) => session.setAnimValues(TRAIN_ID, { [TRAIN_CH]: +s.toFixed(3) }, { history });
  const keyHere = keys.find((k) => k.f === f);
  const curInterp: AnimInterp | null = (() => {
    const sk = session.animSelKeys.find((x) => x.actorId === TRAIN_ID);
    const kf = sk ? sk.frame : f;
    const k = keys.find((x) => x.f === kf);
    return k ? k.i ?? 'auto' : null;
  })();
  const all = tr?.ch[TRAIN_CH] ?? [];
  // di luar rentang key yang ditahan (gerak asli kereta) → kecepatan kereta yang tampil
  const atNow = trainKeyedS(all, tr?.keyHold, f);
  const speed = !all.length
    ? null
    : atNow === null
      ? trainFilm.shown?.speed ?? null
      : (() => {
          const a = trainKeyedS(all, tr?.keyHold, f - 0.5);
          const b = trainKeyedS(all, tr?.keyHold, f + 0.5);
          return a !== null && b !== null ? (b - a) * FPS : a !== null ? (atNow - a) * 2 * FPS : b !== null ? (b - atNow) * 2 * FPS : 0;
        })();
  const next = keys.find((k) => k.f > f);
  const prev = [...keys].reverse().find((k) => k.f <= f);
  const legSpeed = prev && next ? ((next.v - prev.v) / ((next.f - prev.f) / FPS)) * 3.6 : null;

  // stasiun terdekat (di depan / di belakang) dari posisi sekarang
  const nearest = (() => {
    let best: { name: string; d: number } | null = null;
    for (const [name, at] of STOPS) {
      const d = wrap(at - cur);
      const dd = d > ROUTE_LENGTH / 2 ? d - ROUTE_LENGTH : d;
      if (!best || Math.abs(dd) < Math.abs(best.d)) best = { name, d: dd };
    }
    return best;
  })();

  const jumpTo = (name: string) => {
    let best = cur;
    let bd = Infinity;
    const lap = Math.floor(cur / ROUTE_LENGTH) * ROUTE_LENGTH;
    for (const [n, at] of STOPS) {
      if (n !== name) continue;
      for (const k of [-1, 0, 1]) {
        const c = lap + k * ROUTE_LENGTH + at;
        if (Math.abs(c - cur) < bd) {
          bd = Math.abs(c - cur);
          best = c;
        }
      }
    }
    set(best, true);
  };

  const routeDrag = (clientX: number) => {
    const el = routeRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const u = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    set(Math.floor(cur / ROUTE_LENGTH) * ROUTE_LENGTH + u * ROUTE_LENGTH);
  };

  return (
    <div>
      <div className="flex h-[32px] items-center gap-1.5 border-b border-[#1C1C1C] bg-[#2A2A2A] px-2">
        <span className="text-[#F1CB88]"><IconTrain width={15} height={15} /></span>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-[12px] font-medium text-white">Kereta No. 27</div>
          <div className="text-[9.5px] text-[#8E8E8E]">Kendaraan · frame {f}</div>
        </div>
        <button type="button" title="Fokus kamera kerja ke lokomotif (F)" onClick={() => stage.focusAnimActor(TRAIN_ID)} className={iconBtn}>
          <IconFocus width={14} height={14} />
        </button>
        <button type="button" title="Lepas pilihan (Esc)" onClick={() => session.selectAnimActor(null)} className={iconBtn}>
          <IconClose width={13} height={13} />
        </button>
      </div>

      <div className="flex items-center gap-[4px] px-[8px] py-[6px]">
        <Btn
          active={session.animAutoKey}
          onClick={() => session.setAnimAutoKey(!session.animAutoKey)}
          title="Auto-key: nyala = setiap geser langsung jadi key. Mati = pratinjau, tekan I untuk key."
        >
          <span className="h-[8px] w-[8px] rounded-full bg-current" />
          Auto-key
        </Btn>
        <Btn onClick={() => session.keyAnimControl(TRAIN_ID, 'train')} title="Key posisi kereta di playhead (I)">
          <IconKey width={10} height={10} />
          Key
        </Btn>
        <div className="flex-1" />
      </div>

      <div className="flex flex-col gap-[4px] px-[10px] pb-[2px]">
        <InfoLabel>
          {keys.length === 0
            ? 'Belum ada key: kereta ikut gerak bawaan (jadwal / film). Geser nilai atau pilih stasiun untuk menaruhnya.'
            : keys.length === 1
              ? 'Satu key: kereta parkir di titik ini sepanjang film. Tambah key di frame lain untuk menjalankannya.'
              : `${keys.length} key${speed !== null ? ` · ${Math.abs(speed * 3.6).toFixed(1)} km/h di playhead${speed < -0.01 ? ' (mundur)' : ''}` : ''}`}
        </InfoLabel>
        {session.animPreview?.actorId === TRAIN_ID && (
          <InfoLabel tone="warn">Pratinjau belum di-key — tekan I untuk menyimpan, atau pindah frame untuk membatalkan.</InfoLabel>
        )}
      </div>

      <BlenderSection title="Posisi di rel">
        <BlenderScrub
          label="Jarak di rel"
          stacked
          value={+cur.toFixed(1)}
          min={-1e7}
          max={1e7}
          unbounded
          perPx={0.5}
          step={0.1}
          digits={1}
          unit=" m"
          keyed={!!keyHere}
          onToggleKey={() => session.toggleAnimChannelKey(TRAIN_ID, TRAIN_CH)}
          onDragStart={() => session.pushUndoSnapshot()}
          onChange={(v) => set(v)}
        />

        {/* Rute penuh: field slider Blender (isian = posisi di rute), garis stasiun, ◆ key */}
        <div
          ref={routeRef}
          title={`Seret untuk memindahkan kereta di sepanjang rute (${fmtDist(ROUTE_LENGTH)})`}
          className="group relative h-[20px] cursor-ew-resize touch-none select-none overflow-hidden rounded-[4px] bg-[#545454] hover:bg-[#656565]"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            session.pushUndoSnapshot();
            routeDrag(e.clientX);
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) routeDrag(e.clientX);
          }}
        >
          <div className="absolute inset-y-0 left-0 bg-[#4772B3] group-hover:bg-[#5281C6]" style={{ width: `${(wrap(cur) / ROUTE_LENGTH) * 100}%` }} />
          {STOPS.map(([name, at], i) => (
            <div key={i} className="absolute bottom-0 h-[5px] w-px bg-[#BDBDBD]/70" style={{ left: `${(wrap(at) / ROUTE_LENGTH) * 100}%` }} title={name} />
          ))}
          {keys.map((k) => (
            <div key={'k' + k.f} className="absolute top-[2px] h-[4px] w-[4px] -translate-x-1/2 rotate-45 bg-white" style={{ left: `${(wrap(k.v) / ROUTE_LENGTH) * 100}%` }} />
          ))}
          <div className="relative flex h-full items-center justify-between px-[10px] text-[11px] text-[#E6E6E6]">
            <span>Rute</span>
            <span className="tabular-nums">
              {fmtDist(wrap(cur))} / {fmtDist(ROUTE_LENGTH)}
            </span>
          </div>
        </div>

        <BlenderScrub
          label="Geser halus (±50 m)"
          stacked
          value={anchor === null ? 0 : +(cur - anchor).toFixed(1)}
          min={-1e7}
          max={1e7}
          unbounded
          range={50}
          perPx={0.1}
          step={0.1}
          digits={1}
          unit=" m"
          onDragStart={() => {
            session.pushUndoSnapshot();
            setAnchor(cur);
          }}
          onDragEnd={() => setAnchor(null)}
          onChange={(d) => set((anchor ?? cur) + d)}
        />

        {nearest && (
          <div className="text-[11px] text-[#CFCFCF]">
            Stasiun terdekat: <span className="text-[#E6E6E6]">{nearest.name}</span>
            {Math.abs(nearest.d) < 0.5 ? ' · tepat di peron' : ` · ${fmtDist(Math.abs(nearest.d))} ${nearest.d > 0 ? 'di depan' : 'di belakang'}`}
          </div>
        )}
        <div className="flex flex-wrap gap-[4px]">
          {STATION_NAMES.map((n) => (
            <Btn key={n} onClick={() => jumpTo(n)} title={`Taruh kereta di peron ${n} (titik terdekat)`}>
              {n}
            </Btn>
          ))}
        </div>

        <InterpRow session={session} cur={curInterp} />
        {legSpeed !== null && (
          <div className="text-[11px] text-[#CFCFCF]">
            Rata-rata f{prev!.f}→f{next!.f}: <span className="text-[#E6E6E6]">{Math.abs(legSpeed).toFixed(1)} km/h</span>
            {Math.abs(legSpeed) > 70 && <span className="text-[#E6A23C]"> · terlalu cepat untuk kereta uap</span>}
          </div>
        )}
      </BlenderSection>

      <div className="flex flex-col gap-[6px] px-[10px] pb-[10px] pt-[2px]">
        <Btn disabled={!tr} onClick={() => session.clearTrainKeys()} title="Hapus semua key kereta: kereta kembali ke jadwal / gerak film bawaan" className="w-full">
          Kembali ke gerak bawaan
        </Btn>
        <InfoLabel>Rekam kereta langsung di scene: tombol ● Rekam di bar transport → Kereta No. 27 (W gas, S rem).</InfoLabel>
      </div>
    </div>
  );
}
