/**
 * Semua yang bisa diatur dari tampilan sebuah scene: matahari, langit, kabut, cahaya, lensa, dan filter warna.
 * Satu entri di sini otomatis jadi slider di panel Look, baris di timeline Look, dan bisa di-key.
 * Bentuk dan tekstur bangunan bukan urusan look. Itu milik map.
 */
export interface LookValues {
  sunPower: number;
  sunColor: string;
  sunAzimuth: number;
  sunHeight: number;
  shadow: number;
  shadowSoft: number;
  sky: 'polos' | 'cerah' | 'awan' | 'gradasi' | 'malam';
  skyPower: number;
  skyTint: string;
  skyTurn: number;
  view: number;
  fogFrom: number;
  airColor: string;
  haze: number;
  ambient: number;
  ambientSky: string;
  ambientGround: string;
  rim: number;
  rimColor: string;
  rimTurn: number;
  rimHeight: number;
  reflect: number;
  night: boolean;
  surface: 'kartun' | 'realistis';
  charFill: number;
  exposure: number;
  tone: 'film' | 'agx' | 'netral';
  bloom: number;
  bloomFrom: number;
  contact: number;
  sharpen: number;
  vignette: number;
  grain: number;
  saturation: number;
  vibrance: number;
  contrast: number;
  hdr: number;
  fade: number;
  temperature: number;
  tint: number;
  shadowCool: number;
  highWarm: number;
}
export type LookId = keyof LookValues;

interface Common<K extends LookId> {
  id: K;
  label: string;
  group: string;
  hint?: string;
  /** Nilai asalnya dibaca dari map yang terbuka. */
  fromMap?: boolean;
}
export type NumberParam = Common<LookId> & { kind: 'number'; min: number; max: number; step: number; unit?: string; digits?: number; base: number };
export type ColorParam = Common<LookId> & { kind: 'color'; base: string };
export type ChoiceParam = Common<LookId> & { kind: 'choice'; options: Array<{ id: string; label: string }>; base: string };
export type ToggleParam = Common<LookId> & { kind: 'toggle'; base: boolean };
export type LookParam = NumberParam | ColorParam | ChoiceParam | ToggleParam;

const num = (id: LookId, group: string, label: string, min: number, max: number, step: number, base: number, more: Partial<NumberParam> = {}): NumberParam =>
  ({ kind: 'number', id, group, label, min, max, step, base, digits: step < 0.1 ? 2 : step < 1 ? 1 : 0, ...more });

export const LOOK_PARAMS: LookParam[] = [
  num('sunPower', 'Sun', 'Intensity', 0, 8, 0.01, 2.2, { fromMap: true }),
  { kind: 'color', id: 'sunColor', group: 'Sun', label: 'Color', base: '#ffffff', fromMap: true },
  num('sunAzimuth', 'Sun', 'Direction', -180, 180, 0.1, 122.47, { unit: '°', fromMap: true, hint: '0 = map north (−z), 90 = east (+x)' }),
  num('sunHeight', 'Sun', 'Elevation', 2, 90, 0.1, 30.73, { unit: '°', fromMap: true }),
  num('shadow', 'Sun', 'Shadow Strength', 0, 1, 0.01, 1),
  num('shadowSoft', 'Sun', 'Shadow Softness', 0, 8, 0.01, 1.5, { fromMap: true }),
  { kind: 'choice', id: 'sky', group: 'Sky', label: 'Sky', base: 'polos', fromMap: true, options: [
    { id: 'polos', label: 'Solid (fog color)' }, { id: 'cerah', label: 'Clear' }, { id: 'awan', label: 'Clouds (8K)' }, { id: 'gradasi', label: 'Gradient' }, { id: 'malam', label: 'Starry Night' },
  ] },
  num('skyPower', 'Sky', 'Sky Brightness', 0, 3, 0.01, 1),
  { kind: 'color', id: 'skyTint', group: 'Sky', label: 'Sky Tint', base: '#ffffff' },
  num('skyTurn', 'Sky', 'Sky Rotation', -180, 180, 0.1, 0, { unit: '°', hint: 'Turns the clouds. The sun and shadows stay in place' }),
  num('view', 'Atmosphere', 'View Distance', 20, 12000, 1, 1730, { unit: 'm', fromMap: true, hint: 'How far objects stay visible before the fog hides them' }),
  num('fogFrom', 'Atmosphere', 'Fog Start', 0, 3000, 1, 0, { unit: 'm', fromMap: true }),
  { kind: 'color', id: 'airColor', group: 'Atmosphere', label: 'Fog Color', base: '#b5c9d6', fromMap: true },
  num('haze', 'Atmosphere', 'Distance Haze', 0, 1, 0.01, 0, { hint: 'A thin layer of air over the background' }),
  num('ambient', 'Ambient Light', 'Intensity', 0, 4, 0.01, 1, { fromMap: true }),
  { kind: 'color', id: 'ambientSky', group: 'Ambient Light', label: 'From Above', base: '#f8fafc', fromMap: true },
  { kind: 'color', id: 'ambientGround', group: 'Ambient Light', label: 'From Ground', base: '#334155', fromMap: true },
  num('rim', 'Ambient Light', 'Rim Light', 0, 3, 0.01, 0.4, { fromMap: true }),
  { kind: 'color', id: 'rimColor', group: 'Ambient Light', label: 'Rim Color', base: '#e2e8f0', fromMap: true },
  num('rimTurn', 'Ambient Light', 'Rim Direction', -180, 180, 0.1, -174, { unit: '°', fromMap: true, hint: 'Measured from the sun direction' }),
  num('rimHeight', 'Ambient Light', 'Rim Elevation', 0, 90, 0.1, 32, { unit: '°', fromMap: true }),
  num('reflect', 'Ambient Light', 'Sky Reflections', 0, 3, 0.01, 1),
  { kind: 'toggle', id: 'night', group: 'Ambient Light', label: 'Night Lights', base: false, hint: 'Building windows and lamps light up' },
  { kind: 'choice', id: 'surface', group: 'Surface', label: 'Style', base: 'kartun', options: [{ id: 'kartun', label: 'Toon Outline' }, { id: 'realistis', label: 'Realistic' }] },
  num('charFill', 'Surface', 'Character Fill', 0, 1, 0.01, 0.42, { hint: 'Light that still reaches the side of a character turned away from the lamp or in shadow' }),
  num('exposure', 'Lens', 'Exposure', -4, 4, 0.01, 0, { unit: 'EV' }),
  { kind: 'choice', id: 'tone', group: 'Lens', label: 'Tone Curve', base: 'film', options: [{ id: 'film', label: 'Film (ACES)' }, { id: 'agx', label: 'Soft (AgX)' }, { id: 'netral', label: 'Neutral' }] },
  num('bloom', 'Lens', 'Bloom', 0, 6, 0.01, 1),
  num('bloomFrom', 'Lens', 'Bloom Threshold', 0.2, 4, 0.01, 1.02),
  num('contact', 'Lens', 'Contact Shadows', 0, 3, 0.01, 1),
  num('sharpen', 'Lens', 'Sharpness', 0, 1.5, 0.01, 0),
  num('vignette', 'Lens', 'Vignette', 0, 1, 0.01, 0.07),
  num('grain', 'Lens', 'Grain', 0, 1, 0.01, 0),
  num('saturation', 'Color Grading', 'Saturation', 0, 2, 0.01, 1),
  num('vibrance', 'Color Grading', 'Vibrance', -1, 1.5, 0.01, 0, { hint: 'Boosts only the colors that are still pale' }),
  num('contrast', 'Color Grading', 'Contrast', -2, 4, 0.01, 1),
  num('hdr', 'Color Grading', 'HDR', 0, 1, 0.01, 0, { hint: 'Lifts the shadows and holds back the highlights' }),
  num('fade', 'Color Grading', 'Faded Blacks', 0, 0.3, 0.001, 0, { digits: 3 }),
  num('temperature', 'Color Grading', 'Temperature', -1, 1, 0.01, 0, { hint: 'Left is cool, right is warm' }),
  num('tint', 'Color Grading', 'Tint', -1, 1, 0.01, 0, { hint: 'Left is green, right is magenta' }),
  num('shadowCool', 'Color Grading', 'Cool Shadows', -2, 4, 0.01, 0),
  num('highWarm', 'Color Grading', 'Warm Highlights', -2, 6, 0.01, 0),
];
export const LOOK_GROUPS = [...new Set(LOOK_PARAMS.map((p) => p.group))];
export const lookParam = Object.fromEntries(LOOK_PARAMS.map((p) => [p.id, p])) as Record<LookId, LookParam>;
/** Nilai netral. Yang `fromMap` diganti nilai asli map (`World.light`) saat map dimuat. */
export const LOOK_BASE = Object.fromEntries(LOOK_PARAMS.map((p) => [p.id, p.base])) as unknown as LookValues;
