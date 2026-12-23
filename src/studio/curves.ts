/** Kurva transisi: preset easing, bezier bebas, dan evaluatornya. Dipakai kamera, gerak, dan look. */

export type CurvePresetId =
  | 'hold'
  | 'linear'
  | 'sineIn'
  | 'sineOut'
  | 'sineInOut'
  | 'cubicIn'
  | 'cubicOut'
  | 'cubicInOut'
  | 'quartOut'
  | 'expoIn'
  | 'expoOut'
  | 'expoInOut'
  | 'backOut'
  | 'smoothPath'
  | 'custom';

export type BezierTuple = [number, number, number, number];

export interface CurveSpec {
  preset: CurvePresetId;
  bezier: BezierTuple;
  customId?: string;
}

export interface CustomCurvePreset {
  id: string;
  name: string;
  bezier: BezierTuple;
}

export const CURVE_PRESETS: Array<{ id: Exclude<CurvePresetId, 'custom'>; label: string; group: string; bezier: BezierTuple }> = [
  { id: 'hold', label: 'Hold (Instant Cut)', group: 'Cut', bezier: [0, 0, 0, 0] },
  { id: 'linear', label: 'Linear', group: 'Basic', bezier: [0.0, 0.0, 1.0, 1.0] },
  { id: 'sineInOut', label: 'Sine In-Out', group: 'Smooth', bezier: [0.37, 0.0, 0.63, 1.0] },
  { id: 'sineOut', label: 'Sine Out', group: 'Smooth', bezier: [0.61, 1.0, 0.88, 1.0] },
  { id: 'sineIn', label: 'Sine In', group: 'Smooth', bezier: [0.12, 0.0, 0.39, 0.0] },
  { id: 'smoothPath', label: 'Smooth Path (Spline)', group: 'Cinema', bezier: [0.0, 0.0, 1.0, 1.0] },
  { id: 'cubicInOut', label: 'Cubic In-Out', group: 'Cinema', bezier: [0.65, 0.0, 0.35, 1.0] },
  { id: 'cubicOut', label: 'Cubic Out', group: 'Cinema', bezier: [0.33, 1.0, 0.68, 1.0] },
  { id: 'cubicIn', label: 'Cubic In', group: 'Cinema', bezier: [0.32, 0.0, 0.67, 0.0] },
  { id: 'quartOut', label: 'Quart Out (Brake)', group: 'Snappy', bezier: [0.25, 1.0, 0.5, 1.0] },
  { id: 'expoOut', label: 'Expo Out (Whip Stop)', group: 'Snappy', bezier: [0.16, 1.0, 0.3, 1.0] },
  { id: 'expoInOut', label: 'Expo In-Out', group: 'Snappy', bezier: [0.87, 0.0, 0.13, 1.0] },
  { id: 'expoIn', label: 'Expo In (Whip Start)', group: 'Snappy', bezier: [0.7, 0.0, 0.84, 0.0] },
  { id: 'backOut', label: 'Overshoot (Handheld)', group: 'Organic', bezier: [0.34, 1.38, 0.64, 1.0] },
];

export function makeCurve(preset: Exclude<CurvePresetId, 'custom'> = 'cubicInOut'): CurveSpec {
  const found = CURVE_PRESETS.find((p) => p.id === preset) ?? CURVE_PRESETS[5];
  return { preset: found.id, bezier: [...found.bezier] as BezierTuple };
}

/** Evaluator Cubic-Bezier 1D waktu -> progres menggunakan Newton-Raphson + bisection fallback (presisi After Effects / CSS). */
export function evalCubicBezier(t: number, [x1, y1, x2, y2]: BezierTuple): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;

  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (u: number) => ((ax * u + bx) * u + cx) * u;
  const sampleDerivX = (u: number) => (3 * ax * u + 2 * bx) * u + cx;
  const sampleY = (u: number) => ((ay * u + by) * u + cy) * u;

  let u = t;
  for (let i = 0; i < 6; i++) {
    const err = sampleX(u) - t;
    if (Math.abs(err) < 1e-6) return sampleY(u);
    const d = sampleDerivX(u);
    if (Math.abs(d) < 1e-6) break;
    u = Math.min(1, Math.max(0, u - err / d));
  }
  let lo = 0;
  let hi = 1;
  u = t;
  for (let i = 0; i < 12; i++) {
    const x = sampleX(u);
    if (Math.abs(x - t) < 1e-6) break;
    if (t > x) lo = u;
    else hi = u;
    u = 0.5 * (lo + hi);
  }
  return sampleY(u);
}

export function evalCurve(t: number, curve: CurveSpec | undefined): number {
  if (!curve) return t;
  if (curve.preset === 'hold') return t >= 1 ? 1 : 0;
  if (curve.preset === 'linear' || curve.preset === 'smoothPath') return Math.max(0, Math.min(1, t));
  return evalCubicBezier(Math.max(0, Math.min(1, t)), curve.bezier);
}
