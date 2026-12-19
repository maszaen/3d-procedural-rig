/**
 * TrainAnimInspector.tsx — Panel Animasi untuk kereta No. 27 (track `__train`).
 *
 *  • Kanal tunggal "jarak di rel" (m sepanjang rute, absolut). Tanpa key = gerak bawaan (jadwal / film set).
 *  • Satu key = kereta parkir di titik itu sepanjang film. Dua key atau lebih = berjalan dari titik ke titik
 *    (Ease In-Out = berangkat & berhenti halus, Ease Out = datang lalu melambat masuk stasiun).
 *  • Posisi diatur sebagai jarak (meter) dari peron terdekat: tombol peron untuk loncat, lalu field jarak untuk
 *    menggeser halus (10 px = 1 m, Shift lebih halus, klik untuk ketik). Tanpa slider rute: seluruh rute (km)
 *    dalam beberapa senti layar terlalu peka.
 */
import { useState } from 'react';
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
const fmtM = (m: number) => `${Math.abs(m) >= 100 ? m.toFixed(0) : m.toFixed(1)} m`;

export function TrainAnimInspector({ session, stage }: { session: RigmoSession; stage: RigmoStage }) {
  // peron acuan dikunci selama seret / ketik agar nilai tidak meloncat saat peron terdekat berganti
  const [refLock, setRefLock] = useState<{ name: string; at: number } | null>(null);
  const [legDrag, setLegDrag] = useState(false);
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
  // segmen benar-benar berkecepatan tetap hanya bila key awalnya Linear dan tidak ada key penahan di dalamnya
  const legLinear = !!prev && !!next && prev.i === 'linear' && !all.some((k) => k.f > prev.f && k.f < next.f);

  // peron terdekat (posisi absolut di putaran rute yang sama dengan kereta)
  const nearest = (() => {
    let best: { name: string; at: number } | null = null;
    for (const [name, at] of STOPS) {
      const d = wrap(at - cur);
      const dd = d > ROUTE_LENGTH / 2 ? d - ROUTE_LENGTH : d;
      if (!best || Math.abs(dd) < Math.abs(best.at - cur)) best = { name, at: cur + dd };
    }
    return best;
  })();
  const ref = refLock ?? nearest;
  const offset = ref ? cur - ref.at : 0;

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
          <InfoLabel tone="warn">Pratinjau belum di-key. Tekan I untuk menyimpan, atau pindah frame untuk membatalkan.</InfoLabel>
        )}
      </div>

      <BlenderSection title="Posisi di rel">
        <div className="text-[11px] text-[#9E9E9E]">Taruh di peron</div>
        <div className="flex flex-wrap gap-[4px]">
          {STATION_NAMES.map((n) => (
            <Btn key={n} active={!!nearest && nearest.name === n && Math.abs(cur - nearest.at) < 0.5} onClick={() => jumpTo(n)} title={`Taruh kereta tepat di peron ${n}`}>
              {n}
            </Btn>
          ))}
        </div>

        {ref && (
          <>
            <div data-train-offset>
              <BlenderScrub
                label={`Dari peron ${ref.name}`}
                title="Jarak kereta dari peron (meter). Minus = sebelum peron, plus = sudah lewat. Seret: 10 px = 1 m, Shift = lebih halus, Ctrl = per 1 m. Klik untuk ketik."
                stacked
                value={+offset.toFixed(1)}
                min={-1e7}
                max={1e7}
                unbounded
                perPx={0.1}
                step={0.1}
                digits={1}
                unit=" m"
                keyed={!!keyHere}
                onToggleKey={() => session.toggleAnimChannelKey(TRAIN_ID, TRAIN_CH)}
                onDragStart={() => {
                  session.pushUndoSnapshot();
                  setRefLock(ref);
                }}
                onDragEnd={() => setRefLock(null)}
                onChange={(v) => set(ref.at + v)}
              />
            </div>
            <div className="text-[11px] text-[#9E9E9E]">
              {Math.abs(offset) < 0.5
                ? `Tepat di peron ${ref.name}`
                : `${fmtM(Math.abs(offset))} ${offset < 0 ? 'sebelum' : 'lewat'} peron ${ref.name}`}
            </div>
          </>
        )}

        <InterpRow session={session} cur={curInterp} />
        {legSpeed !== null && prev && next && (
          <>
            <div data-train-leg>
              <BlenderScrub
                label={`${legLinear ? 'Kecepatan tetap' : 'Kecepatan rata-rata'} f${prev.f} → f${next.f}`}
                title="Kecepatan konstan di antara dua key ini (minus = mundur). Mengubahnya membuat segmen Linear dan menggeser key sesudahnya. Seret: 10 px = 1 km/h, klik untuk ketik."
                stacked
                value={+legSpeed.toFixed(1)}
                min={-300}
                max={300}
                unbounded
                perPx={0.1}
                step={0.1}
                digits={1}
                unit=" km/h"
                onDragStart={() => {
                  session.pushUndoSnapshot();
                  setLegDrag(true);
                }}
                onDragEnd={() => setLegDrag(false)}
                onChange={(v) => session.setTrainLegSpeed(prev.f, next.f, v, !legDrag)}
              />
            </div>
            {!legLinear && <div className="text-[11px] text-[#9E9E9E]">Belum tetap (kurva {prev.i === 'easeOut' ? 'Ease Out' : prev.i === 'easeInOut' ? 'Ease In-Out' : prev.i === 'step' ? 'Tahan' : 'Halus'}). Ubah angkanya untuk kecepatan tetap.</div>}
            {Math.abs(legSpeed) > 70 && <div className="text-[11px] text-[#E6A23C]">Terlalu cepat untuk kereta uap</div>}
          </>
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
