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
import { BlenderScrub, BlenderSection, Btn } from './BlenderWidgets';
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

      <div className="mb-2 flex items-center gap-1 border-b border-[#1C1C1C] bg-[#2C2C2C] px-2 py-1.5">
        <button
          type="button"
          onClick={() => session.setAnimAutoKey(!session.animAutoKey)}
          title="Auto-key: nyala = setiap geser langsung jadi key. Mati = pratinjau, tekan I untuk key."
          className={`flex h-[24px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[4px] px-2 text-[11px] ${
            session.animAutoKey ? 'bg-[#5A2424] text-white' : 'bg-[#3A3A3A] text-[#CFCFCF] hover:bg-[#474747]'
          }`}
        >
          <span className={`h-[8px] w-[8px] rounded-full ${session.animAutoKey ? 'bg-[#FF5A5A]' : 'bg-[#7A7A7A]'}`} />
          Auto-key
        </button>
        <Btn variant="primary" onClick={() => session.keyAnimControl(TRAIN_ID, 'train')} title="Key posisi kereta di playhead (I)">
          <IconKey width={10} height={10} />
          Key
        </Btn>
        <div className="flex-1" />
      </div>

      <div className={`mx-2 mb-1.5 rounded-[3px] px-2 py-1 text-[10.5px] leading-relaxed ${keys.length ? 'bg-[#22314A] text-[#BFD3F2]' : 'bg-[#2B2B2B] text-[#A8A8A8]'}`}>
        {keys.length === 0
          ? 'Belum ada key: kereta ikut gerak bawaan (jadwal / film). Geser slider atau pilih stasiun untuk menaruhnya.'
          : keys.length === 1
          ? 'Satu key: kereta parkir di titik ini sepanjang film. Tambah key di frame lain untuk menjalankannya.'
          : `${keys.length} key · ${speed !== null ? `${Math.abs(speed * 3.6).toFixed(1)} km/h di playhead${speed < -0.01 ? ' (mundur)' : ''}` : ''}`}
      </div>
      {session.animPreview?.actorId === TRAIN_ID && (
        <div className="mx-2 mb-1 rounded-[3px] bg-[#4A3E22] px-2 py-1 text-[10.5px] text-[#F1D9A0]">
          Pratinjau belum di-key — tekan I untuk menyimpan, atau pindah frame untuk membatalkan.
        </div>
      )}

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

        <div className="mt-2 text-[10.5px] text-[#A8A8A8]">Seluruh rute · {fmtDist(ROUTE_LENGTH)}</div>
        <div
          ref={routeRef}
          title="Seret untuk memindahkan kereta di sepanjang rute"
          className="relative mx-0.5 mt-1 h-[26px] cursor-ew-resize touch-none select-none"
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
          <div className="absolute inset-x-0 top-[9px] h-[4px] rounded-full bg-[#1E1E1E]" />
          {STOPS.map(([name, at], i) => (
            <div key={i} className="absolute top-[4px] h-[14px] w-[2px] -translate-x-1/2 bg-[#8A7A60]" style={{ left: `${(wrap(at) / ROUTE_LENGTH) * 100}%` }} title={name} />
          ))}
          {keys.map((k) => (
            <div key={'k' + k.f} className="absolute top-[18px] h-[5px] w-[5px] -translate-x-1/2 rotate-45 bg-[#E6C15A]" style={{ left: `${(wrap(k.v) / ROUTE_LENGTH) * 100}%` }} />
          ))}
          <div
            className="absolute top-[11px] h-[14px] w-[14px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#1E1E1E] bg-[#F1CB88] shadow"
            style={{ left: `${(wrap(cur) / ROUTE_LENGTH) * 100}%` }}
          />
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
          <div className="mt-1 text-[10.5px] text-[#9A9A9A]">
            Stasiun terdekat: <span className="text-[#F1CB88]">{nearest.name}</span>
            {Math.abs(nearest.d) < 0.5 ? ' · tepat di peron' : ` · ${fmtDist(Math.abs(nearest.d))} ${nearest.d > 0 ? 'di depan' : 'di belakang'}`}
          </div>
        )}
        <div className="mt-1.5 flex flex-wrap gap-1">
          {STATION_NAMES.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => jumpTo(n)}
              title={`Taruh kereta di peron ${n} (titik terdekat)`}
              className="h-[22px] cursor-pointer rounded-[3px] bg-[#545454] px-1.5 text-[10px] text-[#E6E6E6] hover:bg-[#656565]"
            >
              {n}
            </button>
          ))}
        </div>

        <InterpRow session={session} cur={curInterp} />
        {legSpeed !== null && (
          <div className="mt-1 text-[10.5px] text-[#9A9A9A]">
            Rata-rata f{prev!.f}→f{next!.f}: <span className="text-[#E6E6E6]">{Math.abs(legSpeed).toFixed(1)} km/h</span>
            {Math.abs(legSpeed) > 70 && <span className="text-[#FFB86B]"> · terlalu cepat untuk kereta uap</span>}
          </div>
        )}
      </BlenderSection>

      <div className="px-2.5 py-2">
        <button
          type="button"
          disabled={!tr}
          onClick={() => session.clearTrainKeys()}
          title="Hapus semua key kereta: kereta kembali ke jadwal / gerak film bawaan"
          className="h-[24px] w-full cursor-pointer rounded-[3px] bg-[#545454] text-[11px] text-[#E6E6E6] hover:bg-[#656565] disabled:cursor-default disabled:opacity-40"
        >
          Kembali ke gerak bawaan (hapus semua key kereta)
        </button>
        <div className="mt-2 text-[10px] leading-relaxed text-[#8E8E8E]">
          Kereta juga bisa dikemudikan sendiri di Playtest (E di dekat kabin lokomotif) lalu direkam dengan F9; take itu
          bisa dipasang di sini sebagai key.
        </div>
      </div>
    </div>
  );
}
