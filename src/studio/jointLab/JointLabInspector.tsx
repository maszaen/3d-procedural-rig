/**
 * JointLabInspector.tsx — Sidebar Review 24 Case Rintangan + Sudut Kamera + Indikator Sendi + Telemetri Sudut Sendi Live.
 */
import { useState, useSyncExternalStore } from 'react';
import type { Terrain } from '../../sim/terrain';
import {
  type CaseCategory,
  type JointLabStore,
  type ReviewCameraMode,
  type ReviewStatus,
} from './jointLabCases';

interface Props {
  store: JointLabStore;
  terrain: Terrain;
  widthPx: number;
}

type FilterId = 'all' | CaseCategory;

export function JointLabInspector({ store, terrain, widthPx }: Props) {
  useSyncExternalStore(store.subscribe, () => store.getSnapshotKey());

  const [filter, setFilter] = useState<FilterId>('all');
  const specs = store.allSpecs;
  const filtered = filter === 'all' ? specs : specs.filter((s) => s.category === filter);

  const curSpec = store.currentSpec;
  const curReview = store.getCaseReview(curSpec.id);
  const tel = store.getLiveTelemetry();

  let okCount = 0;
  let fixCount = 0;
  for (const s of specs) {
    const st = store.getCaseReview(s.id).status;
    if (st === 'good') okCount++;
    else if (st === 'needs_fix') fixCount++;
  }

  return (
    <aside
      style={{ width: `${widthPx}px` }}
      className="flex shrink-0 select-none flex-col overflow-y-auto bg-[#232323] text-[11.5px] text-[#E5E5E5]"
    >
      {/* ═══════════════════ 1. DAFTAR LENGKAP 36 CASE (KUDA, NAIK/TURUN, RAGDOLL & RINTANGAN) ═══════════════════ */}
      <div className="border-b border-[#161616] p-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-bold tracking-wide text-[#FBBF24]">
            MOTION REVIEW LAB ({specs.length} CASE + SLOW-MO)
          </span>
          <span className="font-mono text-[10px] text-[#A3A3A3]">
            ✓{okCount} · Revisi:{fixCount}
          </span>
        </div>

        {/* Filter Kategori */}
        <div className="mb-2 flex flex-wrap gap-1">
          {(
            [
              { id: 'all', label: `Semua (${specs.length})` },
              { id: 'horse_mount', label: '🐎 Naik/Turun Kuda (7)' },
              { id: 'horse_action', label: '🐴 Aksi & Ragdoll Kuda (3)' },
              { id: 'ragdoll_revive', label: '🤸 Ragdoll & Bangun (2)' },
              { id: 'flat', label: 'Flat (3)' },
              { id: 'terraces', label: 'Teras (4)' },
              { id: 'curbs', label: 'Platform (4)' },
              { id: 'stairs', label: 'Tangga (4)' },
              { id: 'prosotan', label: 'Prosotan (4)' },
              { id: 'special', label: 'Jump/Bridge (5)' },
            ] as Array<{ id: FilterId; label: string }>
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`cursor-pointer rounded-[3px] px-1.5 py-0.5 text-[10px] ${
                filter === f.id
                  ? 'bg-[#2563EB] font-semibold text-white'
                  : 'bg-[#303030] text-[#B5B5B5] hover:bg-[#3C3C3C]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* List 24 Case */}
        <div className="max-h-[245px] space-y-1 overflow-y-auto rounded-[4px] border border-[#171717] bg-[#181818] p-1">
          {filtered.map((sp) => {
            const active = store.selectedCaseId === sp.id;
            const rev = store.getCaseReview(sp.id);
            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => store.selectCase(sp.id, terrain)}
                className={`flex w-full cursor-pointer items-center justify-between gap-1.5 rounded-[3px] px-2 py-1.5 text-left transition-colors ${
                  active
                    ? 'bg-[#253B5E] text-white ring-1 ring-[#60A5FA]'
                    : 'bg-[#222222] text-[#D4D4D4] hover:bg-[#2C2C2C]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-[2px] bg-[#111] px-1.5 py-0.2 font-mono text-[10px] font-bold text-[#FBBF24]">
                      {sp.code}
                    </span>
                    <span className="truncate text-[11px] font-medium">{sp.title}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[9.5px] text-[#9CA3AF]">
                    <span className="uppercase font-semibold text-[#93C5FD]">{sp.gaitType}</span>
                    <span>•</span>
                    <span className="truncate">{sp.obstacleLabel}</span>
                  </div>
                </div>

                {rev.status !== 'unreviewed' && (
                  <span
                    className={`shrink-0 rounded-[3px] px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                      rev.status === 'good'
                        ? 'bg-[#15803D] text-white'
                        : 'bg-[#DC2626] text-white'
                    }`}
                  >
                    {rev.status === 'good' ? '✓ OK' : 'REVISI'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Status & Catatan Singkat Case Aktif */}
        <div className="mt-2 rounded-[4px] border border-[#323232] bg-[#1B1B1B] p-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold text-[#FCD34D]">
              [{curSpec.code}] {curSpec.title}
            </span>
          </div>
          <p className="mt-0.5 text-[10px] leading-snug text-[#A3A3A3]">{curSpec.description}</p>

          <div className="mt-2 grid grid-cols-3 gap-1">
            {(
              [
                { id: 'unreviewed', label: 'Belum Cek', cls: 'bg-[#333] text-[#CFCFCF]' },
                { id: 'needs_fix', label: '⚠ Perlu Revisi', cls: 'bg-[#7F1D1D] text-[#FECACA]' },
                { id: 'good', label: '✓ Sudah Bagus', cls: 'bg-[#14532D] text-[#BBF7D0]' },
              ] as Array<{ id: ReviewStatus; label: string; cls: string }>
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => store.setReviewStatus(curSpec.id, st.id)}
                className={`cursor-pointer rounded-[3px] py-1 text-[10px] font-semibold ${
                  curReview.status === st.id ? `${st.cls} ring-1 ring-white` : 'bg-[#292929] text-[#9E9E9E] hover:bg-[#353535]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <textarea
            rows={2}
            value={curReview.note}
            onChange={(e) => store.setReviewNote(curSpec.id, e.target.value)}
            placeholder={`Catatan revisi ${curSpec.code} (tersimpan otomatis di localStorage)...`}
            className="mt-1.5 w-full resize-none rounded-[3px] border border-[#343434] bg-[#121212] px-2 py-1 text-[10.5px] text-white outline-none focus:border-[#3B82F6]"
          />
        </div>
      </div>

      {/* ═══════════════════ 2. SUDUT KAMERA REVIEW & INDIKATOR SENDI 3D ═══════════════════ */}
      <div className="border-b border-[#161616] p-2.5">
        <div className="mb-1.5 text-[11px] font-bold tracking-wide text-[#93C5FD]">
          KAMERA FOLLOW &amp; INDIKATOR SENDI
        </div>

        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { id: 'sideRight', label: 'Samping Kanan' },
              { id: 'sideLeft', label: 'Samping Kiri' },
              { id: 'front34', label: '3/4 Depan' },
              { id: 'back34', label: '3/4 Belakang' },
              { id: 'free', label: 'Bebas (WASD)' },
            ] as Array<{ id: ReviewCameraMode; label: string }>
          ).map((cm) => (
            <button
              key={cm.id}
              type="button"
              onClick={() => store.setCameraMode(cm.id)}
              className={`cursor-pointer rounded-[3px] py-1 text-[10px] font-medium ${
                store.cameraMode === cm.id
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-[#303030] text-[#CCCCCC] hover:bg-[#3D3D3D]'
              }`}
            >
              {cm.label}
            </button>
          ))}
        </div>

        {store.cameraMode !== 'free' && (
          <div className="mt-2 flex items-center justify-between gap-2 text-[10.5px]">
            <span className="text-[#A3A3A3]">Jarak Kamera:</span>
            <input
              type="range"
              min={1.6}
              max={8.5}
              step={0.1}
              value={store.cameraDist}
              onChange={(e) => store.setCameraDist(Number(e.target.value))}
              className="flex-1 cursor-pointer accent-[#3B82F6]"
            />
            <span className="w-[34px] text-right font-mono text-[10px]">{store.cameraDist.toFixed(1)}m</span>
          </div>
        )}

        <div className="mt-2.5 space-y-1.5">
          {(
            [
              { key: 'showJointDots', label: 'Titik Sendi Berwarna (15 Sendi)', color: '#F59E0B' },
              { key: 'showDirectionArrows', label: 'Panah Arah Tekuk Lutut/Siku/Badan', color: '#38BDF8' },
              { key: 'showMotionTrails', label: 'Garis Jejak Ayunan Tangan & Kaki', color: '#60A5FA' },
              { key: 'showFootTargets', label: 'Cincin Tumpuan & Target Pijakan', color: '#10B981' },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center justify-between rounded-[3px] bg-[#1B1B1B] px-2 py-1 text-[10.5px] hover:bg-[#262626]"
            >
              <span className="flex items-center gap-1.5">
                <span style={{ backgroundColor: item.color }} className="h-2 w-2 rounded-full" />
                <span>{item.label}</span>
              </span>
              <input
                type="checkbox"
                checked={store.indicators[item.key]}
                onChange={(e) => store.setIndicators({ [item.key]: e.target.checked })}
                className="accent-[#3B82F6]"
              />
            </label>
          ))}
        </div>
      </div>

      {/* ═══════════════════ 3. TELEMETRI SUDUT SENDI LIVE (MEMUDAHKAN LAPORAN REVISI) ═══════════════════ */}
      <div className="p-2.5">
        <div className="mb-1.5 text-[11px] font-bold tracking-wide text-[#34D399]">
          DATA SENDI PADA DETIK {store.currentTimeSec.toFixed(2)}s
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-[4px] border border-[#2E2E2E] bg-[#181818] p-2 font-mono text-[10px]">
          <div>
            <span className="text-[#8E8E8E]">Mode:</span>{' '}
            <span className="font-bold text-white">{tel.gaitLabel}</span> ({tel.speed} m/s)
          </div>
          <div>
            <span className="text-[#8E8E8E]">Tanah:</span>{' '}
            <span className="text-[#FBBF24]">+{tel.groundY.toFixed(2)}m</span>
          </div>
          <div>
            <span className="text-[#34D399]">Lutut Kiri:</span>{' '}
            <span className="text-white">{tel.kneeLDeg}°</span>
          </div>
          <div>
            <span className="text-[#FB7185]">Lutut Kanan:</span>{' '}
            <span className="text-white">{tel.kneeRDeg}°</span>
          </div>
          <div>
            <span className="text-[#60A5FA]">Siku Kiri:</span>{' '}
            <span className="text-white">{tel.elbowLDeg}°</span>
          </div>
          <div>
            <span className="text-[#C084FC]">Siku Kanan:</span>{' '}
            <span className="text-white">{tel.elbowRDeg}°</span>
          </div>
          <div>
            <span className="text-[#8E8E8E]">Condong Badan:</span>{' '}
            <span className="text-white">{tel.torsoPitchDeg}°</span>
          </div>
          <div>
            <span className="text-[#8E8E8E]">Miring/Twist:</span>{' '}
            <span className="text-white">
              {tel.torsoRollDeg}° / {tel.torsoTwistDeg}°
            </span>
          </div>
          <div className={tel.leftStance ? 'text-[#34D399]' : 'text-[#737373]'}>
            Kaki Kiri: {tel.leftStance ? '● MENAPAK' : '○ AYUN'}
          </div>
          <div className={tel.rightStance ? 'text-[#FB7185]' : 'text-[#737373]'}>
            Kaki Kanan: {tel.rightStance ? '● MENAPAK' : '○ AYUN'}
          </div>
        </div>
      </div>
    </aside>
  );
}
