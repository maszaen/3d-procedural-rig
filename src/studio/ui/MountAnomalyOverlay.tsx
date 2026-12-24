/**
 * MountAnomalyOverlay.tsx — Panel HUD Log Anomali Biomekanis Naik–Turun Kuda Real-Time di Layar!
 *
 * Menampilkan setiap pelanggaran sendi/ROM, kecepatan ayunan (whip-snap), nembus tanah, nembus kuda,
 * nyilang anggota tubuh, & tulang melar secara langsung saat animasi naik–turun berjalan,
 * sekaligus tersinkron otomatis ke file disk `logs/mount_anomalies.log`.
 */
import { useEffect, useRef, useState } from 'react';
import {
  mountAnomalyLog,
  type AnomalyCategory,
  type MountAnomalyEntry,
} from '../../sim/mountAnomalyDetector';

const CAT_BADGE: Record<AnomalyCategory, { label: string; cls: string }> = {
  GROUND_CLIP: { label: 'GROUND', cls: 'bg-[#7C2D12] text-[#FDBA74]' },
  HORSE_CLIP: { label: 'HORSE', cls: 'bg-[#7F1D1D] text-[#FCA5A5]' },
  LIMB_CROSS: { label: 'NYILANG', cls: 'bg-[#581C87] text-[#E9D5FF]' },
  JOINT_ROM: { label: 'ROM', cls: 'bg-[#78350F] text-[#FDE68A]' },
  JOINT_SNAP: { label: 'SNAP', cls: 'bg-[#831843] text-[#F9A8D4]' },
  BONE_STRETCH: { label: 'TULANG', cls: 'bg-[#1E3A8A] text-[#BFDBFE]' },
};

export function MountAnomalyOverlay({ visible }: { visible: boolean }) {
  const [, setTick] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [filterCat, setFilterCat] = useState<AnomalyCategory | 'ALL'>('ALL');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return mountAnomalyLog.subscribe(() => setTick((t) => t + 1));
  }, []);

  const entries: MountAnomalyEntry[] =
    filterCat === 'ALL'
      ? mountAnomalyLog.entries
      : mountAnomalyLog.entries.filter((e) => e.category === filterCat);

  const summary = mountAnomalyLog.getSummary();

  useEffect(() => {
    if (!collapsed && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries.length, collapsed]);

  if (!visible) return null;

  if (!mountAnomalyLog.enabled) {
    return (
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto absolute bottom-3 right-2.5 z-30 flex items-center gap-1.5 rounded-[4px] border border-[#181818] bg-[#1A1A1A]/90 px-2 py-1 text-[10.5px] text-[#A1A1AA]"
      >
        <span className="inline-block h-2 w-2 rounded-full bg-[#52525B]" />
        <span>Mount Anomaly Detector: OFF</span>
        <button
          type="button"
          onClick={() => mountAnomalyLog.setEnabled(true)}
          className="cursor-pointer rounded bg-[#333333] px-1.5 py-0.5 text-[10px] text-[#E5E7EB] hover:bg-[#464646]"
        >
          Enable
        </button>
      </div>
    );
  }

  const downloadLog = () => {
    const blob = new Blob([mountAnomalyLog.exportText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mount_anomalies_${new Date().toISOString().replace(/[:.]/g, '-')}.log`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="pointer-events-auto absolute bottom-3 right-2.5 z-30 flex w-[460px] max-w-[calc(100%-20px)] flex-col overflow-hidden rounded-[4px] border border-[#181818] bg-[#1A1A1A]/94 text-[#EAEAEA] shadow-[0_6px_22px_rgba(0,0,0,0.65)] backdrop-blur-sm"
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between border-b border-[#2C2C2C] bg-[#242424] px-2.5 py-1.5 text-[11px]">
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              summary.critical > 0
                ? 'animate-pulse bg-[#EF4444]'
                : summary.warn > 0
                  ? 'bg-[#F59E0B]'
                  : 'bg-[#22C55E]'
            }`}
          />
          <span className="font-semibold text-[#F3F4F6]">Mount Anomaly Detector</span>
          <span className="rounded bg-[#3B1717] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FCA5A5]">
            CRIT {summary.critical}
          </span>
          <span className="rounded bg-[#3D2B10] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FDE68A]">
            WARN {summary.warn}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => mountAnomalyLog.setEnabled(false)}
            title="Turn the detector off (the per-tick audit stops, no lag)"
            className="cursor-pointer rounded bg-[#4A1D1D] px-1.5 py-0.5 text-[10px] text-[#FCA5A5] hover:bg-[#5E2525]"
          >
            OFF
          </button>
          <button
            type="button"
            onClick={downloadLog}
            title="Download the log as a .log file"
            className="cursor-pointer rounded bg-[#333333] px-1.5 py-0.5 text-[10px] text-[#E5E7EB] hover:bg-[#464646]"
          >
            Save .log
          </button>
          <button
            type="button"
            onClick={() => mountAnomalyLog.clear(true)}
            title="Clear the on-screen log and logs/mount_anomalies.log"
            className="cursor-pointer rounded bg-[#333333] px-1.5 py-0.5 text-[10px] text-[#E5E7EB] hover:bg-[#464646]"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="cursor-pointer rounded bg-[#333333] px-1.5 py-0.5 text-[10px] text-[#E5E7EB] hover:bg-[#464646]"
          >
            {collapsed ? 'Expand' : 'Collapse'}
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          {/* Category Filter Chips + Disk File Sync Path */}
          <div className="flex flex-wrap items-center justify-between gap-1 border-b border-[#292929] bg-[#202020] px-2 py-1 text-[9.5px]">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setFilterCat('ALL')}
                className={`cursor-pointer rounded px-1.5 py-0.5 font-mono ${
                  filterCat === 'ALL' ? 'bg-[#4772B3] text-white' : 'bg-[#2E2E2E] text-[#BDBDBD] hover:bg-[#3A3A3A]'
                }`}
              >
                ALL ({summary.total})
              </button>
              {(['GROUND_CLIP', 'HORSE_CLIP', 'LIMB_CROSS', 'JOINT_ROM', 'JOINT_SNAP', 'BONE_STRETCH'] as AnomalyCategory[]).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCat(cat)}
                    className={`cursor-pointer rounded px-1.5 py-0.5 font-mono ${
                      filterCat === cat ? 'ring-1 ring-white ' + CAT_BADGE[cat].cls : 'bg-[#2B2B2B] text-[#B5B5B5] hover:bg-[#383838]'
                    }`}
                  >
                    {CAT_BADGE[cat].label}:{summary.byCategory[cat]}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="flex items-center justify-between border-b border-[#252525] bg-[#181818] px-2.5 py-0.5 font-mono text-[9.5px] text-[#9CA3AF]">
            <span>File: versi-max/{mountAnomalyLog.lastLogFilePath}</span>
            <span
              className={
                mountAnomalyLog.fileSyncStatus === 'synced'
                  ? 'text-[#4ADE80]'
                  : mountAnomalyLog.fileSyncStatus === 'error'
                    ? 'text-[#F87171]'
                    : 'text-[#9CA3AF]'
              }
            >
              {mountAnomalyLog.fileSyncStatus === 'synced'
                ? '● DISK SYNCED'
                : mountAnomalyLog.fileSyncStatus === 'error'
                  ? '● SYNC ERR'
                  : '○ READY'}
            </span>
          </div>

          {/* Live Scrollable Anomaly Feed */}
          <div
            ref={scrollRef}
            className="max-h-[210px] min-h-[78px] overflow-y-auto px-2 py-1 font-mono text-[10px] leading-[1.35]"
          >
            {entries.length === 0 ? (
              <div className="py-5 text-center text-[#787878]">
                No anomalies detected yet. Play a mount or dismount animation to audit it live.
              </div>
            ) : (
              entries.slice(-120).map((e) => (
                <div
                  key={e.id}
                  className={`mb-1 rounded border-l-2 px-1.5 py-1 ${
                    e.severity === 'CRITICAL'
                      ? 'border-[#EF4444] bg-[#2D1414]/90'
                      : 'border-[#F59E0B] bg-[#2B2111]/85'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[9.5px]">
                    <div className="flex items-center gap-1">
                      <span className={`rounded px-1 py-0.2 font-bold ${CAT_BADGE[e.category].cls}`}>
                        {CAT_BADGE[e.category].label}
                      </span>
                      <span className="font-bold text-white">{e.joint}</span>
                      <span className="text-[#D1D5DB]">{e.code}</span>
                    </div>
                    <span className="text-[#9CA3AF]">
                      {e.source} · t={e.simTimeSec.toFixed(2)}s {e.phaseU >= 0 ? `(${Math.round(e.phaseU * 100)}%)` : ''}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[#E5E7EB]">
                    <span className="font-semibold text-[#FCA5A5]">{e.measured}</span>{' '}
                    <span className="text-[#9CA3AF]">(limit {e.limit})</span> · {e.message}
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
