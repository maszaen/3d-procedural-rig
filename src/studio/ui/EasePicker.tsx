/**
 * EasePicker.tsx — pemilih easing SEDERHANA untuk gerak kamera: Lokasi & Rotasi terpisah, satu klik.
 * Lokasi = kanal px/py/pz. Rotasi = rx/ry/rz + titik bidik tx/ty/tz (arah pandang mode Free Aim / Track To).
 */
import { memo, useRef, type RefObject } from 'react';
import { CURVE_PRESETS, evalCurve, makeCurve, type CamChannel, type ChannelCurves, type CurveSpec } from '../rigmoFormat';
import type { RigmoSession } from '../rigmoSession';

export type EaseGroup =
  | 'loc'
  | 'rot'
  | 'focal'
  | 'roll'
  | 'shake'
  | 'shakeFreq'
  | 'focusDist'
  | 'aperture'
  | 'motionBlur'
  | 'exposure'
  | 'aim'
  | 'follow'
  | 'smoothPos'
  | 'smoothTrack';
export const GROUP_CH: Record<EaseGroup, string[]> = {
  loc: ['px', 'py', 'pz'],
  rot: ['rx', 'ry', 'rz', 'tx', 'ty', 'tz'],
  focal: ['focal'],
  roll: ['roll'],
  shake: ['shake'],
  shakeFreq: ['shakeFreq'],
  focusDist: ['focusDist'],
  aperture: ['aperture'],
  motionBlur: ['motionBlur'],
  exposure: ['exposure'],
  aim: ['aim'],
  follow: ['follow'],
  smoothPos: ['smoothPos'],
  smoothTrack: ['smoothTrack'],
};
export const GROUP_LABEL: Record<EaseGroup, string> = {
  loc: 'Position',
  rot: 'Rotation / Aim',
  focal: 'Focal Length',
  roll: 'Dutch Roll',
  shake: 'Shake Strength',
  shakeFreq: 'Shake Frequency',
  focusDist: 'Focus Distance',
  aperture: 'Aperture',
  motionBlur: 'Motion Blur',
  exposure: 'Exposure',
  aim: 'Track To (aim)',
  follow: 'Follow Position',
  smoothPos: 'Position Smoothing',
  smoothTrack: 'Aim Smoothing',
};
/** Track (kanal keyframe) pemilik tiap grup easing. */
export const GROUP_TRACK: Record<EaseGroup, CamChannel> = {
  loc: 'transform',
  rot: 'transform',
  focal: 'lens',
  roll: 'lens',
  shake: 'shake',
  shakeFreq: 'shake',
  focusDist: 'optics',
  aperture: 'optics',
  motionBlur: 'optics',
  exposure: 'optics',
  aim: 'track',
  follow: 'track',
  smoothPos: 'smooth',
  smoothTrack: 'smooth',
};
/** Baris easing yang tampil di bawah tiap track timeline. */
export const TRACK_GROUPS: Record<CamChannel, EaseGroup[]> = {
  transform: ['loc', 'rot'],
  lens: ['focal', 'roll'],
  shake: ['shake', 'shakeFreq'],
  optics: ['focusDist', 'aperture', 'motionBlur', 'exposure'],
  track: ['aim', 'follow'],
  smooth: ['smoothPos', 'smoothTrack'],
};
type CurvedKey = { curve: CurveSpec; chCurves?: ChannelCurves };

type PresetId = Exclude<CurveSpec['preset'], 'custom'>;
export const EASES: Array<{ id: PresetId; label: string; hint: string }> = [
  { id: 'smoothPath', label: 'Smooth Path', hint: 'flows through every key without stopping' },
  { id: 'linear', label: 'Linear', hint: 'constant speed' },
  { id: 'cubicInOut', label: 'Ease In-Out', hint: 'slow start, slow end' },
  { id: 'cubicIn', label: 'Ease In', hint: 'slow start, fast end' },
  { id: 'cubicOut', label: 'Ease Out', hint: 'fast start, slow end' },
  { id: 'sineInOut', label: 'Soft', hint: 'gentle in-out' },
  { id: 'expoInOut', label: 'Strong', hint: 'sharp in-out' },
  { id: 'expoOut', label: 'Whip Stop', hint: 'shoots off, then brakes' },
  { id: 'expoIn', label: 'Whip Start', hint: 'waits, then shoots off' },
  { id: 'backOut', label: 'Overshoot', hint: 'goes slightly past, then settles' },
  { id: 'hold', label: 'Hold', hint: 'waits, then jumps at the next key' },
];

export const nameOf = (c: CurveSpec) =>
  c.preset === 'custom' ? 'Custom' : EASES.find((e) => e.id === c.preset)?.label ?? CURVE_PRESETS.find((p) => p.id === c.preset)?.label ?? c.preset;

/** Kurva efektif grup pada key (null = kanal-kanalnya berbeda). */
export function groupCurve(key: CurvedKey, g: EaseGroup): CurveSpec | null {
  const cs = GROUP_CH[g].map((ch) => key.chCurves?.[ch] ?? key.curve);
  const s0 = JSON.stringify(cs[0]);
  return cs.every((c) => JSON.stringify(c) === s0) ? cs[0] : null;
}

/** Terapkan preset ke semua kanal grup pada key (satu langkah undo). */
export function applyGroupEase(session: RigmoSession, cameraId: string, keyId: string, g: EaseGroup, id: PresetId) {
  GROUP_CH[g].forEach((ch, i) => session.setKeyChannelCurve(cameraId, GROUP_TRACK[g], keyId, ch, makeCurve(id), i === 0));
}

const thumbs = new Map<string, string>();
export function EaseThumb({ curve, w = 34, h = 22, color = '#E6E6E6' }: { curve: CurveSpec; w?: number; h?: number; color?: string }) {
  const id = `${w}|${h}|${JSON.stringify(curve)}`, pts = thumbs.get(id) ?? Array.from({ length: 25 }, (_, i) => {
    const u = i / 24;
    // Jalur halus lewat semua key: digambar sebagai gelombang supaya beda dari garis lurus.
    const v = curve.preset === 'smoothPath' ? 0.5 + 0.42 * Math.sin((u - 0.25) * Math.PI * 2) : evalCurve(u, curve);
    return `${(2 + u * (w - 4)).toFixed(1)},${(h - 3 - v * (h - 6)).toFixed(1)}`;
  }).join(' ');
  thumbs.set(id, pts);
  return (
    <svg width={w} height={h} aria-hidden="true" className="shrink-0">
      <rect x={0.5} y={0.5} width={w - 1} height={h - 1} rx={2} fill="#161616" stroke="#2E2E2E" />
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.6} />
    </svg>
  );
}

/** Kisi tombol preset bergambar. */
export function EaseGrid({ current, onPick, ...rest }: {
  current: CurveSpec | null;
  onPick: (id: PresetId) => void;
  cols?: number;
  /** Smooth Path hanya bermakna untuk gerak posisi/bidikan kamera. */
  allowSmoothPath?: boolean;
}) {
  const pick = useRef(onPick);
  pick.current = onPick;
  return <Grid {...rest} chosen={current?.preset} pick={pick} />;
}
const Grid = memo(function Grid({ chosen, pick, cols = 5, allowSmoothPath = true }: { chosen?: string; pick: RefObject<(id: PresetId) => void>; cols?: number; allowSmoothPath?: boolean }) {
  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {EASES.filter((e) => allowSmoothPath || e.id !== 'smoothPath').map((e) => {
        const on = chosen === e.id;
        return (
          <button
            key={e.id}
            type="button"
            title={`${e.label}: ${e.hint}`}
            onClick={() => pick.current(e.id)}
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
});
