/**
 * Katalog look. Preset hanya menulis yang berbeda dari nilai netral; sisanya mengikuti map.
 * Dapat tampilan baru yang bagus di sebuah scene? Daftarkan di sini (atau lewat "Simpan sebagai preset" di panel
 * Look, yang menyimpannya ke folder `looks/`), jangan menulis shader baru.
 */
import type { LookValues } from './params';

export interface LookPreset {
  id: string;
  name: string;
  about: string;
  values: Partial<LookValues>;
  /** `filter` = hanya warna dan lensa, cocok ditaruh sebagai klip di timeline. */
  kind: 'suasana' | 'filter';
}

export const LOOK_PRESETS: LookPreset[] = [
  {
    id: 'map', kind: 'suasana', name: 'Map Default', about: 'The map\'s own light with standard grading.',
    values: { exposure: -0.12, contact: 1.8, sharpen: 0.2, vibrance: 0.45, contrast: 2.2, haze: 0.12, shadowCool: 1.25, highWarm: 2.8 },
  },
  {
    id: 'wpit07', kind: 'suasana', name: 'Film Daylight', about: 'Film daylight: warm sun, 8K clouds, dusty air, restrained colors.',
    values: {
      sky: 'awan', surface: 'realistis',
      sunPower: 3.32, sunColor: '#ffefda', sunAzimuth: 122.12, sunHeight: 44.56, shadowSoft: 2.05,
      view: 1730, fogFrom: 0, airColor: '#b5c9d6',
      ambient: 1.43, ambientSky: '#f6fbff', ambientGround: '#e3c7a4', rim: 0.46, rimColor: '#c4e3ff', rimTurn: -79.85, rimHeight: 25.84,
      saturation: 0.89, contrast: 1, shadowCool: 1, highWarm: 1, vignette: 0.065,
    },
  },
  {
    id: 'ceria', kind: 'suasana', name: 'Cartoon Day', about: 'Bright and playful: blue sky, soft shadows, candy colors, toon outlines.',
    values: {
      charFill: 0.58, sky: 'awan', surface: 'kartun', tone: 'netral',
      sunPower: 2.4, sunColor: '#fff9ee', sunAzimuth: 152, sunHeight: 47, shadow: 0.85, shadowSoft: 1.6,
      view: 1900, fogFrom: 0, airColor: '#bcd9ec', haze: 0.05,
      ambient: 2.25, ambientSky: '#eef6ff', ambientGround: '#cfc6b6', rim: 0.5,
      exposure: 0.02, saturation: 1.04, vibrance: 0.28, contrast: 0.55, hdr: 0.2, contact: 1, sharpen: 0.15, temperature: -0.07, shadowCool: 0.3, highWarm: 0, vignette: 0.03,
    },
  },
  {
    id: 'pagi', kind: 'suasana', name: 'Misty Morning', about: 'Low sun, thick fog, soft colors.',
    values: {
      sky: 'gradasi', surface: 'realistis', skyTint: '#cfdbe6',
      sunPower: 2.1, sunColor: '#ffdcb4', sunAzimuth: 98, sunHeight: 13, shadow: 0.75, shadowSoft: 4.5,
      view: 320, fogFrom: 0, airColor: '#d3dbe0', ambient: 1.35, ambientSky: '#dfe9f3', ambientGround: '#b9aa93', rim: 0.5,
      saturation: 0.82, contrast: 0.6, bloom: 1.6, fade: 0.02,
    },
  },
  {
    id: 'fajar', kind: 'suasana', name: 'Sunrise', about: 'Low golden sun from the east, clear mountains, toon outlines, a breath of mist.',
    values: {
      sky: 'gradasi', surface: 'kartun', skyTint: '#ffd9c4', skyPower: 1.08,
      sunPower: 3.5, sunColor: '#ffd2a5', sunAzimuth: 74, sunHeight: 15, shadow: 0.85, shadowSoft: 2.2, exposure: 0.12,
      view: 1250, fogFrom: 0, airColor: '#eec3a0', haze: 0.06, ambient: 2.15, ambientSky: '#c8d4f0', ambientGround: '#bd9470', rim: 0.8, rimColor: '#ffc08c', reflect: 0.7,
      saturation: 0.94, contrast: 0.9, bloom: 1.4, highWarm: 0.6, shadowCool: 1.4, vignette: 0.06,
    },
  },
  {
    id: 'senja', kind: 'suasana', name: 'Golden Hour', about: 'Sun close to the horizon, orange sky, long shadows.',
    values: {
      sky: 'gradasi', surface: 'realistis', skyTint: '#ffbfc0', skyPower: 1.15,
      sunPower: 4.6, sunColor: '#ffa35c', sunAzimuth: -96, sunHeight: 10, shadowSoft: 2.6, exposure: 0.25,
      view: 1300, fogFrom: 0, airColor: '#e8a878', ambient: 1.05, ambientSky: '#a9b4dc', ambientGround: '#a3683f', rim: 0.8, rimColor: '#ff9f6a', reflect: 0.5,
      saturation: 1.06, contrast: 1.4, bloom: 2.2, highWarm: 2.4, shadowCool: 1.6,
    },
  },
  {
    id: 'mendung', kind: 'suasana', name: 'Overcast', about: 'Even light without hard shadows.',
    values: {
      sky: 'awan', skyPower: 0.62, skyTint: '#c9d0d8', surface: 'realistis',
      sunPower: 0.7, sunColor: '#e6ecf2', shadow: 0.45, shadowSoft: 7,
      view: 700, fogFrom: 0, airColor: '#a9b3bb', ambient: 1.75, ambientSky: '#dbe3ea', ambientGround: '#9a968c', rim: 0.2,
      saturation: 0.72, contrast: 0.9, shadowCool: 1.4,
    },
  },
  {
    id: 'malam', kind: 'suasana', name: 'Moonlit Night', about: 'Moon, stars and glowing building lights.',
    values: {
      sky: 'malam', night: true, surface: 'realistis',
      sunPower: 0.95, sunColor: '#9db9ea', sunAzimuth: 140, sunHeight: 48, shadowSoft: 2.4,
      view: 900, fogFrom: 0, airColor: '#141d2e', ambient: 0.5, ambientSky: '#6f87b8', ambientGround: '#1d2430', rim: 0.35, rimColor: '#7f9fe0', reflect: 0.25,
      saturation: 0.86, contrast: 0.8, bloom: 2.6, bloomFrom: 0.7, shadowCool: 1.6, exposure: 0.35,
    },
  },
  {
    id: 'sore', kind: 'suasana', name: 'Late Sun Indoors', about: 'Inside a wooden room at sunset: dim, warm air, glowing yard outside, toon outlines. Bring the window light with `Lamps.beam`.',
    values: {
      sky: 'gradasi', surface: 'kartun', skyTint: '#ffbfa8', skyPower: 1.15,
      sunPower: 4.2, sunColor: '#ffab66', sunAzimuth: -96, sunHeight: 14, shadow: 0.96, shadowSoft: 2, exposure: 0.2,
      view: 1300, fogFrom: 0, airColor: '#e8a878', haze: 0.05, ambient: 1.55, ambientSky: '#d3c3cc', ambientGround: '#b07d58', rim: 0.35, rimColor: '#ff9f6a', reflect: 0.4,
      saturation: 0.98, contrast: 1.1, bloom: 1.8, highWarm: 1.2, shadowCool: 0.6, vignette: 0.12,
    },
  },
  {
    id: 'lampu', kind: 'suasana', name: 'Lamplit Room', about: 'Inside a house at night: warm lamplight from `Lamps`, blue dark outside the door, toon outlines.',
    values: {
      charFill: 0.55, sky: 'malam', night: true, surface: 'kartun',
      sunPower: 1.5, sunColor: '#8fb0f0', sunAzimuth: -28, sunHeight: 38, shadow: 1, shadowSoft: 2, exposure: 0.25,
      view: 700, fogFrom: 0, airColor: '#18233a', ambient: 0.95, ambientSky: '#b59c98', ambientGround: '#80594a', rim: 0.1, rimColor: '#7f9fe0', reflect: 0.2,
      saturation: 1, contrast: 0.8, bloom: 2, bloomFrom: 0.9, highWarm: 0.8, shadowCool: 0.6, vignette: 0.2,
    },
  },
  {
    id: 'bulan_ruang', kind: 'suasana', name: 'Moonlit Room', about: 'Inside a dark building at night: blue moonlight fill, glass that glints, faces still readable, toon outlines. Bring the window moon and the lantern with `Lamps`.',
    values: {
      charFill: 0.5, sky: 'malam', night: true, surface: 'kartun',
      sunPower: 1.5, sunColor: '#8fb0f0', sunAzimuth: -28, sunHeight: 38, shadow: 1, shadowSoft: 2, exposure: 0.42,
      view: 700, fogFrom: 0, airColor: '#18233a', ambient: 1.6, ambientSky: '#93aae4', ambientGround: '#655f78', rim: 0.3, rimColor: '#8fb4ff', reflect: 0.2,
      saturation: 1, contrast: 0.7, bloom: 2, bloomFrom: 0.9, highWarm: 0.5, shadowCool: 1.1, vignette: 0.2,
    },
  },
  {
    id: 'gua', kind: 'suasana', name: 'Cave Dark', about: 'Inside a cave with no sky and no sun: near black, a breath of cold blue so shapes stay readable, toon outlines. All light comes from `Lamps` with its `cave` option.',
    values: {
      charFill: 0.5, sky: 'malam', night: true, surface: 'kartun',
      sunPower: 0, sunColor: '#8fb0f0', sunAzimuth: -28, sunHeight: 38, shadow: 1, shadowSoft: 2, exposure: 0.42,
      view: 700, fogFrom: 0, airColor: '#0a0f18', ambient: 0.42, ambientSky: '#7f98cf', ambientGround: '#3a3f55', rim: 0.35, rimColor: '#8fb4ff', reflect: 0.15,
      saturation: 1, contrast: 0.8, bloom: 2.2, bloomFrom: 0.85, highWarm: 0.5, shadowCool: 1, vignette: 0.24,
    },
  },
  {
    id: 'malam_biru', kind: 'suasana', name: 'Blue Night', about: 'A clear night where faces stay readable: strong moon, blue air, toon outlines. Lanterns come from `Lamps`.',
    values: {
      charFill: 0.62, sky: 'malam', night: true, surface: 'kartun', skyPower: 1.2,
      sunPower: 2.1, sunColor: '#a9c4ff', sunAzimuth: -95, sunHeight: 34, shadow: 0.95, shadowSoft: 2, exposure: 0.3,
      view: 900, fogFrom: 0, airColor: '#1b2a47', ambient: 1.45, ambientSky: '#8ea6dc', ambientGround: '#545c78', rim: 0.7, rimColor: '#9cbcff', reflect: 0.4,
      saturation: 0.95, contrast: 0.9, bloom: 2.2, bloomFrom: 0.8, shadowCool: 1, highWarm: 0.5, vignette: 0.14,
    },
  },
  {
    id: 'subuh', kind: 'suasana', name: 'Before Dawn', about: 'The last minutes of the night: a deep blue sky going pale in the east, no sun yet, lanterns still needed. Follows Blue Night. Lanterns come from `Lamps`.',
    values: {
      charFill: 0.62, sky: 'gradasi', night: true, surface: 'kartun', skyTint: '#5d74b4', skyPower: 0.52,
      sunPower: 1.5, sunColor: '#b4c4f4', sunAzimuth: -95, sunHeight: 26, shadow: 0.8, shadowSoft: 3, exposure: 0.2,
      view: 1100, fogFrom: 0, airColor: '#80606f', haze: 0.03, ambient: 1.55, ambientSky: '#8fa0d6', ambientGround: '#6a6074', rim: 0.6, rimColor: '#ffb7a0', reflect: 0.4,
      saturation: 0.96, contrast: 0.9, bloom: 2, bloomFrom: 0.8, shadowCool: 1.2, highWarm: 0.7, vignette: 0.12,
    },
  },
  { id: 'netral', kind: 'filter', name: 'Neutral', about: 'Every grading control at zero.', values: { saturation: 1, vibrance: 0, contrast: 0, hdr: 0, fade: 0, temperature: 0, tint: 0, shadowCool: 0, highWarm: 0, grain: 0, vignette: 0, bloom: 0, sharpen: 0 } },
  { id: 'aksi', kind: 'filter', name: 'Teal & Orange', about: 'Hard contrast, blue shadows, orange highlights.', values: { contrast: 2.2, saturation: 0.94, shadowCool: 2.6, highWarm: 3.2, sharpen: 0.4, vignette: 0.22, grain: 0.12 } },
  { id: 'tegang', kind: 'filter', name: 'Cold Suspense', about: 'Cold, faded and closed in.', values: { saturation: 0.55, temperature: -0.35, contrast: 1.8, vignette: 0.42, grain: 0.2, exposure: -0.25 } },
  { id: 'kenangan', kind: 'filter', name: 'Warm Nostalgia', about: 'Warm, with faded blacks and a soft glow.', values: { saturation: 0.78, temperature: 0.35, fade: 0.09, bloom: 2.8, bloomFrom: 0.7, contrast: 0.2, vignette: 0.3, grain: 0.16 } },
  { id: 'noir', kind: 'filter', name: 'Film Noir', about: 'High-contrast black and white.', values: { saturation: 0, contrast: 2.8, grain: 0.32, vignette: 0.4 } },
  { id: 'sepia', kind: 'filter', name: 'Vintage Sepia', about: 'Sepia with coarse grain.', values: { saturation: 0.12, temperature: 0.8, tint: 0.08, fade: 0.07, contrast: 0.9, grain: 0.4, vignette: 0.5 } },
  { id: 'hdr', kind: 'filter', name: 'HDR', about: 'Lifted shadows, full color, sharp detail.', values: { hdr: 0.6, saturation: 1.18, vibrance: 0.3, sharpen: 0.6, contrast: 1 } },
];
