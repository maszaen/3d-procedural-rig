/** Jenis tumbuhan dan bentuknya. Ukuran meter pada pohon dewasa; di map besarnya diatur per pohon. */
import { sprays, tufts } from './grow.mjs';
import { cactus, flowers, hedge, knee, lily, log, rosette, tuft } from './small.mjs';

const mix = (a, b, k) => a + (b - a) * k;
/** Tajuk dari satu gumpalan tengah dan beberapa gumpalan di sekelilingnya. */
const crown = ({ y, r, h, ring = 6, size = 0.52, out = 0.6, lift = 0.1 }) => (rnd) => {
  const list = [{ x: 0, y: y + h * 0.18, z: 0, r: r * 0.62, h: h * 0.78, w: 1.5 }], a0 = rnd() * 6.28;
  for (let i = 0; i < ring; i++) {
    const a = a0 + (i / ring) * 6.28 + (rnd() - 0.5) * 0.6, d = r * out * mix(0.8, 1.15, rnd()), s = size * mix(0.78, 1.16, rnd());
    list.push({ x: Math.cos(a) * d, y: y + h * (lift + (rnd() - 0.5) * 0.75), z: Math.sin(a) * d, r: r * s, h: h * s * 0.72, w: s * s });
  }
  return list;
};

export const SPECIES = {
  /** Cemara gunung: kerucut rapat sampai dekat tanah. */
  fir: {
    kind: 'conifer', axis: true, bark: 'pine', leaf: 'pine', height: 14, trunk: 0.2, wobble: 0.006, flare: 0.55, clear: 0.07, count: 132, spread: 0.225, sag: 0.36, lift: 0.22, twig: 1.05,
    profile: (t) => (1 - t) ** 0.86 * 0.97 + 0.035, angle: (t) => mix(-6, 44, t ** 1.4), foliage: sprays({ size: 1.36, gap: 0.4, tile: 'pine' }), every: 4, seeds: [11, 27, 43],
  },
  /** Ponderosa: batang jingga tinggi dan bersih, jarumnya bergumpal di ujung dahan. */
  pine: {
    kind: 'conifer', axis: true, bark: 'pine', leaf: 'pine', height: 16, trunk: 0.27, top: 0.03, wobble: 0.012, flare: 0.4, clear: 0.36, count: 42, spread: 0.215, sag: 0.1, lift: 0.22, twig: 0.95, crowd: 0.95,
    profile: (t) => Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)) ** 0.7 * mix(1, 0.62, t) + 0.05, angle: (t) => mix(4, 56, t ** 1.3), foliage: tufts({ size: 0.92, tile: 'pine', twigs: 6 }), every: 4, seeds: [5, 71],
  },
  oak: {
    kind: 'broadleaf', bark: 'oak', leaf: 'oak', top: 9.4, stem: 3.1, trunk: 0.3, flare: 0.6, step: 0.42, kill: 0.62, light: 620, twist: 0.42, twigR: 0.011, floor: 2.3, twig: 0.98, fan: 3.4, deep: 0.3,
    lobes: crown({ y: 6.0, r: 3.9, h: 4.0, ring: 7 }), every: 4, seeds: [3, 19],
  },
  /** Cottonwood: pohon peneduh khas kota tepi sungai di Barat. */
  cottonwood: {
    kind: 'broadleaf', bark: 'willow', leaf: 'poplar', top: 12.5, stem: 3.9, trunk: 0.34, flare: 0.5, step: 0.5, kill: 0.74, light: 680, twist: 0.3, up: 0.2, twigR: 0.012, floor: 3.1, twig: 1.12, fan: 3.5, deep: 0.32,
    lobes: crown({ y: 8, r: 4.1, h: 4.7, ring: 7, out: 0.55, lift: 0.02 }), every: 4, seeds: [8, 33],
  },
  aspen: {
    kind: 'broadleaf', bark: 'birch', leaf: 'poplar', top: 11, stem: 9.4, trunk: 0.15, flare: 0.3, ribs: 0.05, wobble: 0.018, step: 0.4, kill: 0.6, light: 420, twist: 0.3, up: 0.25, twigR: 0.009, floor: 3.4, reach: 2.6, twig: 0.86, fan: 3.2, deep: 0.45,
    lobes: (rnd) => Array.from({ length: 6 }, (_, i) => ({ x: (rnd() - 0.5) * 1.3, y: 4.4 + i * 1.12, z: (rnd() - 0.5) * 1.3, r: [1.35, 1.72, 1.7, 1.45, 1.1, 0.7][i] * mix(0.88, 1.12, rnd()), h: 1.05, w: [1.2, 1.7, 1.6, 1.3, 0.8, 0.4][i] })), every: 4, seeds: [21, 52],
  },
  /** Aspen musim gugur. Bentuknya sama, daunnya emas. */
  goldaspen: { like: 'aspen', leaf: 'aspen', deep: 0.5, seeds: [21, 37] },
  /** Bald cypress rawa: pangkal batang melebar beralur, tajuk rata, lumut janggut menggantung. */
  cypress: {
    kind: 'broadleaf', bark: 'willow', leaf: 'ash', top: 13.5, stem: 12.2, trunk: 0.42, flare: 1.35, flareUp: 2.6, ribs: 0.42, ribCount: 7, wobble: 0.014, step: 0.46, kill: 0.7, light: 640, twist: 0.4, up: 0.02, twigR: 0.011, floor: 5.4, reach: 3.4, taper: 0.8, twig: 1.12, fan: 4, deep: 0.36, moss: 0.26, mossSize: 1,
    lobes: (rnd) => Array.from({ length: 12 }, (_, i) => { const t = i / 11, a = i * 2.4 + rnd(), d = mix(2.4, 0.25, t ** 1.7) * mix(0.75, 1.15, rnd()); return { x: Math.cos(a) * d, y: 6.6 + t * 6.7, z: Math.sin(a) * d, r: mix(1.75, 1.2, t) * mix(0.85, 1.2, rnd()), h: mix(0.7, 0.95, t), w: 1 }; }), every: 4, seeds: [14, 64],
  },
  /** Live oak: batang pendek, dahan raksasa mendatar, tajuk selebar rumah, berjanggut lumut. */
  liveoak: {
    kind: 'broadleaf', bark: 'oak', leaf: 'oak', top: 9, stem: 2.1, trunk: 0.62, flare: 0.55, step: 0.56, kill: 0.84, light: 900, twist: 0.62, up: 0, stiff: 0.6, twigR: 0.013, floor: 2.4, twig: 1.12, fan: 3.2, deep: 0.3, moss: 0.24, mossSize: 1.1,
    lobes: crown({ y: 5.6, r: 7.2, h: 2.8, ring: 11, size: 0.36, out: 0.68, lift: 0 }), every: 4, seeds: [6],
  },
  /** Semak daun lebar. */
  bush: {
    kind: 'broadleaf', bark: 'oak', leaf: ['ash', 'oak'], top: 1.5, stem: 0.45, shoots: 6, trunk: 0.022, flare: 0, ribs: 0, barkTile: 0.4, step: 0.17, kill: 0.24, light: 120, twist: 0.5, twigR: 0.005, floor: 0.1, twig: 0.46, fan: 3, leafy: 5, deep: 0.36, thinNear: 0.0072, thin: 1,
    lobes: (rnd) => Array.from({ length: 5 }, (_, i) => { const a = i * 1.26 + rnd(), d = i ? 0.42 : 0; return { x: Math.cos(a) * d, y: 0.62 + rnd() * 0.25, z: Math.sin(a) * d, r: 0.52, h: 0.48, w: 1 }; }), every: 5, seeds: [2, 9],
  },
  /** Semak kering gurun: rendah, jarang, bercabang rapat. */
  sage: {
    kind: 'broadleaf', bark: 'willow', leaf: 'ash', top: 1.05, stem: 0.3, shoots: 8, trunk: 0.02, flare: 0, ribs: 0, barkTile: 0.4, step: 0.13, kill: 0.19, light: 110, twist: 0.6, twigR: 0.005, floor: 0.08, twig: 0.27, fan: 2.6, leafy: 4, deep: 0.4, thinNear: 0.0062, thin: 1,
    lobes: (rnd) => Array.from({ length: 6 }, (_, i) => { const a = i * 1.05 + rnd(), d = i ? 0.4 : 0; return { x: Math.cos(a) * d, y: 0.42 + rnd() * 0.16, z: Math.sin(a) * d, r: 0.36, h: 0.3, w: 1 }; }), every: 5, seeds: [17],
  },
  /* Yang dibuat `small.mjs`. `sheet` = lembar gambar daunnya, `bare` = tampilan Solid memakai kayunya saja. */
  /** Saguaro: muda tanpa lengan, lalu satu, dua, dan tiga lengan. */
  saguaro: { make: cactus, bark: 'cactus', sheet: 'small', bare: true, arms: [0, 1, 2, 3], heights: [2.2, 3.3, 4, 4.6], trunk: [0.23, 0.23, 0.25, 0.27], seeds: [3, 5, 8, 13] },
  /** Pagar tanaman dipangkas rata, sepotong 1 m. */
  hedge: { make: hedge, bark: 'oak', leaf: ['oak', 'ash'], tall: 0.9, thick: 0.86, deep: 0.3, calm: 0.4, leafSize: 0.21, seeds: [4, 12] },
  daisy: { make: flowers, bark: 'willow', sheet: 'small', leaf: 'daisy', blooms: 34, size: 0.085, calm: 0.6, seeds: [2] },
  susan: { like: 'daisy', leaf: 'susan', blooms: 32, size: 0.095, seeds: [6] },
  cornflower: { like: 'daisy', leaf: 'cornflower', blooms: 38, size: 0.075, seeds: [7] },
  poppy: { like: 'daisy', leaf: 'poppy', blooms: 26, size: 0.105, seeds: [9] },
  /** Alang-alang di tepi air. */
  reed: { make: tuft, bark: 'willow', sheet: 'small', leaf: ['reed', 'grass', 'reed'], tall: 1.15, count: 13, spread: 0.2, lean: 0.3, seeds: [5, 10] },
  wheat: { make: tuft, bark: 'willow', sheet: 'small', leaf: ['wheat'], tall: 0.95, count: 16, spread: 0.12, lean: 0.17, seeds: [3] },
  /** Sayur berdaun di ladang. */
  greens: { make: rosette, bark: 'willow', leaf: ['ash', 'oak'], tall: 0.5, count: 26, calm: 0.5, seeds: [8] },
  /** Teratai: daun saja, atau dengan bunga. `unit` = ukurannya di map, di sini jari-jari daun besarnya. */
  lily: { make: lily, bark: 'willow', sheet: 'small', calm: 0.1, bare: true, unit: 0.45, seeds: [2, 5] },
  knee: { make: knee, bark: 'willow', bare: true, tall: 0.7, seeds: [1, 6] },
  /** Batang kayu rebah sepanjang 2 m, garis tengah 0,44 m. */
  log: { make: log, bark: 'oak', sheet: 'small', bare: true, tall: 0.44, seeds: [4] },
};
// `like`: sama dengan jenis itu, kecuali yang ditulis.
for (const [k, o] of Object.entries(SPECIES)) if (o.like) SPECIES[k] = { ...SPECIES[o.like], ...o };
