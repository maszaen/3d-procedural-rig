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
  num('sunPower', 'Matahari', 'Terang', 0, 8, 0.01, 2.2, { fromMap: true }),
  { kind: 'color', id: 'sunColor', group: 'Matahari', label: 'Warna', base: '#ffffff', fromMap: true },
  num('sunAzimuth', 'Matahari', 'Arah', -180, 180, 0.1, 122.47, { unit: '°', fromMap: true, hint: '0 = utara peta (−z), 90 = timur (+x)' }),
  num('sunHeight', 'Matahari', 'Tinggi', 2, 90, 0.1, 30.73, { unit: '°', fromMap: true }),
  num('shadow', 'Matahari', 'Gelap bayangan', 0, 1, 0.01, 1),
  num('shadowSoft', 'Matahari', 'Lembut bayangan', 0, 8, 0.01, 1.5, { fromMap: true }),
  { kind: 'choice', id: 'sky', group: 'Langit', label: 'Langit', base: 'polos', fromMap: true, options: [
    { id: 'polos', label: 'Polos (warna kabut)' }, { id: 'cerah', label: 'Cerah' }, { id: 'awan', label: 'Berawan (W.Pit 07)' }, { id: 'gradasi', label: 'Gradasi' }, { id: 'malam', label: 'Malam berbintang' },
  ] },
  num('skyPower', 'Langit', 'Terang langit', 0, 3, 0.01, 1),
  { kind: 'color', id: 'skyTint', group: 'Langit', label: 'Warna langit', base: '#ffffff' },
  num('skyTurn', 'Langit', 'Putar langit', -180, 180, 0.1, 0, { unit: '°', hint: 'Awan digeser. Matahari dan bayangan tetap' }),
  num('view', 'Udara', 'Jarak pandang', 20, 12000, 1, 1730, { unit: 'm', fromMap: true, hint: 'Sejauh apa benda masih kelihatan sebelum hilang di kabut' }),
  num('fogFrom', 'Udara', 'Kabut mulai dari', 0, 3000, 1, 0, { unit: 'm', fromMap: true }),
  { kind: 'color', id: 'airColor', group: 'Udara', label: 'Warna kabut', base: '#b5c9d6', fromMap: true },
  num('haze', 'Udara', 'Kabut jauh', 0, 1, 0.01, 0, { hint: 'Lapisan udara tipis di latar belakang' }),
  num('ambient', 'Cahaya sekitar', 'Terang', 0, 4, 0.01, 1, { fromMap: true }),
  { kind: 'color', id: 'ambientSky', group: 'Cahaya sekitar', label: 'Dari atas', base: '#f8fafc', fromMap: true },
  { kind: 'color', id: 'ambientGround', group: 'Cahaya sekitar', label: 'Dari tanah', base: '#334155', fromMap: true },
  num('rim', 'Cahaya sekitar', 'Cahaya belakang', 0, 3, 0.01, 0.4, { fromMap: true }),
  { kind: 'color', id: 'rimColor', group: 'Cahaya sekitar', label: 'Warna belakang', base: '#e2e8f0', fromMap: true },
  num('rimTurn', 'Cahaya sekitar', 'Arah belakang', -180, 180, 0.1, -174, { unit: '°', fromMap: true, hint: 'Dihitung dari arah matahari' }),
  num('rimHeight', 'Cahaya sekitar', 'Tinggi belakang', 0, 90, 0.1, 32, { unit: '°', fromMap: true }),
  num('reflect', 'Cahaya sekitar', 'Pantulan langit', 0, 3, 0.01, 1),
  { kind: 'toggle', id: 'night', group: 'Cahaya sekitar', label: 'Lampu malam', base: false, hint: 'Jendela dan lampu bangunan menyala' },
  { kind: 'choice', id: 'surface', group: 'Permukaan', label: 'Gaya', base: 'kartun', options: [{ id: 'kartun', label: 'Kartun bergaris' }, { id: 'realistis', label: 'Realistis' }] },
  num('exposure', 'Lensa', 'Pencahayaan', -4, 4, 0.01, 0, { unit: 'EV' }),
  { kind: 'choice', id: 'tone', group: 'Lensa', label: 'Kurva cahaya', base: 'film', options: [{ id: 'film', label: 'Film (ACES)' }, { id: 'agx', label: 'Lembut (AgX)' }, { id: 'netral', label: 'Netral' }] },
  num('bloom', 'Lensa', 'Bloom', 0, 6, 0.01, 1),
  num('bloomFrom', 'Lensa', 'Ambang bloom', 0.2, 4, 0.01, 1.02),
  num('contact', 'Lensa', 'Bayangan lipatan', 0, 3, 0.01, 1),
  num('sharpen', 'Lensa', 'Ketajaman', 0, 1.5, 0.01, 0),
  num('vignette', 'Lensa', 'Vinyet', 0, 1, 0.01, 0.07),
  num('grain', 'Lensa', 'Grain', 0, 1, 0.01, 0),
  num('saturation', 'Filter warna', 'Saturasi', 0, 2, 0.01, 1),
  num('vibrance', 'Filter warna', 'Vibrance', -1, 1.5, 0.01, 0, { hint: 'Menaikkan warna yang masih pucat saja' }),
  num('contrast', 'Filter warna', 'Kontras', -2, 4, 0.01, 1),
  num('hdr', 'Filter warna', 'HDR', 0, 1, 0.01, 0, { hint: 'Mengangkat bagian gelap dan menahan bagian terang' }),
  num('fade', 'Filter warna', 'Hitam pudar', 0, 0.3, 0.001, 0, { digits: 3 }),
  num('temperature', 'Filter warna', 'Suhu', -1, 1, 0.01, 0, { hint: 'Kiri dingin, kanan hangat' }),
  num('tint', 'Filter warna', 'Tint', -1, 1, 0.01, 0, { hint: 'Kiri hijau, kanan magenta' }),
  num('shadowCool', 'Filter warna', 'Bayangan dingin', -2, 4, 0.01, 0),
  num('highWarm', 'Filter warna', 'Sorotan hangat', -2, 6, 0.01, 0),
];
export const LOOK_GROUPS = [...new Set(LOOK_PARAMS.map((p) => p.group))];
export const lookParam = Object.fromEntries(LOOK_PARAMS.map((p) => [p.id, p])) as Record<LookId, LookParam>;
/** Nilai netral. Yang `fromMap` diganti nilai asli map (`World.light`) saat map dimuat. */
export const LOOK_BASE = Object.fromEntries(LOOK_PARAMS.map((p) => [p.id, p.base])) as unknown as LookValues;
