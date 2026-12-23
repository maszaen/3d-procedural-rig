/** Data look sebuah scene dan perhitungannya pada satu frame. Tanpa three.js supaya bisa diuji dan dipakai di mana saja. */
import { evalCurve, type CurveSpec } from '../studio/curves';
import { LOOK_BASE, lookParam, type LookId, type LookValues } from './params';
import { LOOK_PRESETS, type LookPreset } from './presets';

export type LookValue = LookValues[LookId];
export interface LookKey {
  id: string;
  f: number;
  v: LookValue;
  /** Kurva menuju key berikutnya. */
  curve: CurveSpec;
}
/** Filter yang berlaku selama rentang tertentu di timeline. */
export interface LookClip {
  id: string;
  /** Id preset, atau kosong bila hanya memakai `values`. */
  preset: string;
  name: string;
  f0: number;
  f1: number;
  fadeIn: number;
  fadeOut: number;
  /** 0..1 */
  strength: number;
  values?: Partial<LookValues>;
}
export interface SceneLook {
  preset: string;
  /** Slider yang digeser di atas preset. */
  values: Partial<LookValues>;
  keys?: Partial<Record<LookId, LookKey[]>>;
  clips?: LookClip[];
}

const custom = new Map<string, LookPreset>();
/** Preset buatan user dari folder `looks/`. */
export function setCustomPresets(list: LookPreset[]) {
  custom.clear();
  for (const p of list) custom.set(p.id, p);
}
export const lookPresets = (): LookPreset[] => [...LOOK_PRESETS, ...custom.values()];
export const lookPreset = (id: string) => custom.get(id) ?? LOOK_PRESETS.find((p) => p.id === id);

const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const srgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const channels = (hex: string) => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
export function mixColor(a: string, b: string, t: number) {
  const A = channels(a), B = channels(b);
  return '#' + A.map((v, i) => Math.round(255 * srgb(v + (B[i] - v) * t)).toString(16).padStart(2, '0')).join('');
}

/** Campur dua nilai sebuah parameter. Pilihan dan sakelar berpindah di tengah. */
export function mixValue(id: LookId, a: LookValue, b: LookValue, t: number): LookValue {
  const p = lookParam[id];
  if (t <= 0) return a;
  if (t >= 1) return b;
  if (p.kind === 'color') return mixColor(a as string, b as string, t);
  if (p.kind !== 'number') return t < 0.5 ? a : b;
  const x = a as number, y = b as number;
  // Jarak pandang terasa logaritmik, arah matahari mengambil jalan terpendek.
  if (id === 'view') return Math.exp(Math.log(x) + (Math.log(y) - Math.log(x)) * t);
  if (id === 'sunAzimuth') return ((((x + ((((y - x) % 360) + 540) % 360 - 180) * t) % 360) + 540) % 360) - 180;
  return x + (y - x) * t;
}

export function lookKeyAt(id: LookId, keys: LookKey[], frame: number): LookValue {
  if (frame <= keys[0].f) return keys[0].v;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (frame < b.f) return mixValue(id, a.v, b.v, evalCurve((frame - a.f) / Math.max(1, b.f - a.f), a.curve));
  }
  return keys[keys.length - 1].v;
}

/** Bobot klip 0..1 pada sebuah frame, termasuk masuk dan keluarnya. */
export function clipWeight(c: LookClip, frame: number) {
  if (frame < c.f0 || frame >= c.f1) return 0;
  const ramp = (d: number, len: number) => (len > 0 ? Math.min(1, d / len) : 1);
  const k = Math.min(ramp(frame - c.f0, c.fadeIn), ramp(c.f1 - frame, c.fadeOut));
  return c.strength * k * k * (3 - 2 * k);
}

/** Look scene pada sebuah frame. `map` = nilai asli map (cahaya, kabut). */
export function evaluateLook(look: SceneLook | undefined, frame: number, map: Partial<LookValues> = {}): LookValues {
  const out: Record<string, LookValue> = { ...LOOK_BASE, ...map, ...lookPreset(look?.preset ?? 'map')?.values, ...look?.values };
  for (const [id, keys] of Object.entries(look?.keys ?? {})) if (keys?.length) out[id] = lookKeyAt(id as LookId, keys, frame);
  for (const c of look?.clips ?? []) {
    const w = clipWeight(c, frame);
    if (w <= 0) continue;
    for (const [id, v] of Object.entries({ ...lookPreset(c.preset)?.values, ...c.values })) out[id] = mixValue(id as LookId, out[id], v, w);
  }
  return out as unknown as LookValues;
}
