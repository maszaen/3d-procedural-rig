/**
 * EasePicker.tsx — pemilih easing SEDERHANA untuk gerak kamera: Lokasi & Rotasi terpisah, satu klik.
 * Lokasi = kanal px/py/pz. Rotasi = rx/ry/rz + titik bidik tx/ty/tz (arah pandang mode Free Aim / Track To).
 */
import { CURVE_PRESETS, evalCurve, makeCurve, type CamTransformKey, type CurveSpec } from '../rigmoFormat';
import type { RigmoSession } from '../rigmoSession';

export type EaseGroup = 'loc' | 'rot';
export const GROUP_CH: Record<EaseGroup, string[]> = {
  loc: ['px', 'py', 'pz'],
  rot: ['rx', 'ry', 'rz', 'tx', 'ty', 'tz'],
};
export const GROUP_LABEL: Record<EaseGroup, string> = { loc: 'Lokasi', rot: 'Rotasi / Arah' };

type PresetId = Exclude<CurveSpec['preset'], 'custom'>;
export const EASES: Array<{ id: PresetId; label: string; hint: string }> = [
  { id: 'linear', label: 'Linear', hint: 'kecepatan konstan' },
  { id: 'cubicInOut', label: 'Ease In-Out', hint: 'mulai pelan, akhir pelan' },
  { id: 'cubicIn', label: 'Ease In', hint: 'mulai pelan, akhir cepat' },
  { id: 'cubicOut', label: 'Ease Out', hint: 'mulai cepat, akhir pelan' },
  { id: 'sineInOut', label: 'Lembut', hint: 'in-out halus' },
  { id: 'expoInOut', label: 'Kuat', hint: 'in-out tajam' },
  { id: 'expoOut', label: 'Whip Stop', hint: 'melesat lalu rem' },
  { id: 'expoIn', label: 'Whip Start', hint: 'diam lalu melesat' },
  { id: 'backOut', label: 'Overshoot', hint: 'lewat sedikit lalu balik' },
  { id: 'hold', label: 'Hold', hint: 'diam, lalu lompat di key berikut' },
];

const nameOf = (c: CurveSpec) =>
  c.preset === 'custom' ? 'Custom' : EASES.find((e) => e.id === c.preset)?.label ?? CURVE_PRESETS.find((p) => p.id === c.preset)?.label ?? c.preset;

/** Kurva efektif grup pada key (null = kanal-kanalnya berbeda). */
export function groupCurve(key: CamTransformKey, g: EaseGroup): CurveSpec | null {
  const cs = GROUP_CH[g].map((ch) => key.chCurves?.[ch] ?? key.curve);
  const s0 = JSON.stringify(cs[0]);
  return cs.every((c) => JSON.stringify(c) === s0) ? cs[0] : null;
}
export function groupLabel(key: CamTransformKey, g: EaseGroup) {
  const c = groupCurve(key, g);
  return c ? nameOf(c) : 'Campuran';
}

/** Terapkan preset ke semua kanal grup pada key (satu langkah undo). */
export function applyGroupEase(session: RigmoSession, cameraId: string, keyId: string, g: EaseGroup, id: PresetId) {
  GROUP_CH[g].forEach((ch, i) => session.setKeyChannelCurve(cameraId, 'transform', keyId, ch, makeCurve(id), i === 0));
}

export function EaseThumb({ curve, w = 34, h = 22, color = '#E6E6E6' }: { curve: CurveSpec; w?: number; h?: number; color?: string }) {
  const pts = Array.from({ length: 25 }, (_, i) => {
    const u = i / 24;
    const v = evalCurve(u, curve);
    return `${(2 + u * (w - 4)).toFixed(1)},${(h - 3 - v * (h - 6)).toFixed(1)}`;
  }).join(' ');
  return (
    <svg width={w} height={h} aria-hidden="true" className="shrink-0">
      <rect x={0.5} y={0.5} width={w - 1} height={h - 1} rx={2} fill="#161616" stroke="#2E2E2E" />
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.6} />
    </svg>
  );
}

/** Kisi tombol preset bergambar. */
export function EaseGrid({ current, onPick, cols = 5 }: { current: CurveSpec | null; onPick: (id: PresetId) => void; cols?: number }) {
  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {EASES.map((e) => {
        const on = current?.preset === e.id;
        return (
          <button
            key={e.id}
            type="button"
            title={`${e.label} — ${e.hint}`}
            onClick={() => onPick(e.id)}
            className={`flex cursor-pointer flex-col items-center gap-0.5 rounded-[3px] border px-0.5 py-1 text-[9.5px] leading-none ${
              on ? 'border-[#FFAF29] bg-[#3E3A32] text-white' : 'border-[#333] bg-[#262626] text-[#CFCFCF] hover:border-[#4772B3] hover:bg-[#2C3446]'
            }`}
          >
            <EaseThumb curve={makeCurve(e.id)} color={on ? '#FFAF29' : '#D8D8D8'} />
            <span className="w-full truncate text-center">{e.label}</span>
          </button>
        );
      })}
    </div>
  );
}
