/**
 * horseCustomization.ts — Katalog Coat Kuda Realistis (Polos + Corak Pinto/Appaloosa/Dapple/Roan/Dun),
 * Gaya Rambut (Mane/Tail/Color), dan Konfigurasi Tack Modular 3D (Saddle, Horn, Stirrups, Blanket,
 * Saddlebags, Bedroll, Bridle) untuk `HorseModel` (`Rigmo Max`).
 */
import * as THREE from 'three';

/* ═══════════════════════ 1. TIPE KUSTOMISASI KUDA ═══════════════════════ */

export type HorseCoatId =
  | 'chestnut'
  | 'bay'
  | 'buckskin'
  | 'palomino'
  | 'cremello'
  | 'grulla'
  | 'dappleGray'
  | 'pintoTobiano'
  | 'pintoPiebald'
  | 'pintoOvero'
  | 'appaloosaBlanket'
  | 'appaloosaLeopard'
  | 'strawberryRoan'
  | 'blueRoan';

export type HorseCoatPattern =
  | 'solid'
  | 'dun_stripe'
  | 'dapple'
  | 'tobiano'
  | 'overo'
  | 'appaloosa_blanket'
  | 'appaloosa_leopard'
  | 'roan';

export type HorseFaceMarking = 'none' | 'star' | 'stripe' | 'blaze' | 'bald';

export type HorseSaddleStyle = 'none' | 'frontier' | 'vaquero' | 'cavalry' | 'rancher' | 'outlaw';
export type HorseHornStyle = 'none' | 'classic' | 'brass' | 'silver' | 'roping';
export type HorseStirrupStyle = 'none' | 'wood' | 'iron' | 'brass' | 'hooded';
export type HorseBlanketStyle =
  | 'none'
  | 'navajo_red'
  | 'turquoise_stripe'
  | 'ochre_sun'
  | 'cavalry_blue'
  | 'sheepskin';
export type HorseSaddlebagStyle = 'none' | 'leather' | 'studded' | 'canvas' | 'collector';
export type HorseBedrollStyle = 'none' | 'canvas' | 'plaid_red' | 'oilskin' | 'pelt';
export type HorseBridleStyle = 'none' | 'classic' | 'silver' | 'rope_halter' | 'cavalry';

export type HorseManeStyle = 'flowing' | 'long' | 'short' | 'braided' | 'mohawk';
export type HorseTailStyle = 'natural' | 'long' | 'short' | 'braided' | 'wild';
export type HorseHairColorId =
  | 'match'
  | 'charcoal'
  | 'espresso'
  | 'chestnut'
  | 'flaxen'
  | 'silver'
  | 'blonde'
  | 'copper';

export interface HorseTackConfig {
  saddleStyle: HorseSaddleStyle;
  hornStyle: HorseHornStyle;
  stirrupStyle: HorseStirrupStyle;
  blanketStyle: HorseBlanketStyle;
  saddlebagStyle: HorseSaddlebagStyle;
  bedrollStyle: HorseBedrollStyle;
  bridleStyle: HorseBridleStyle;
  breastcollar: boolean;
  lantern: boolean;
}

export interface HorseHairConfig {
  maneStyle: HorseManeStyle;
  tailStyle: HorseTailStyle;
  hairColor: HorseHairColorId;
}

export interface CoatPalette {
  id: HorseCoatId;
  label: string;
  group: 'classic' | 'patterned';
  pattern: HorseCoatPattern;
  faceMarking: HorseFaceMarking;
  coatMain: number;
  coatShade: number;
  /** Warna corak sekunder (patch putih/gelap, dapple ring, bintik appaloosa, atau roan fleck) */
  coatPatch: number;
  /** Warna garis punggung (dorsal stripe) atau aksen bay/dun */
  coatAccent: number;
  mane: number;
  maneHighlight: number;
  muzzle: number;
  hoof: number;
  seed: number;
}

/* ═══════════════════════ 2. KATALOG 14 COAT KUDA ASLI (POLOS & BERCORAK) ═══════════════════════ */

export const HORSE_COATS: Record<HorseCoatId, CoatPalette> = {
  chestnut: {
    id: 'chestnut',
    label: 'Chestnut Frontier',
    group: 'classic',
    pattern: 'solid',
    faceMarking: 'blaze',
    coatMain: 0x945536,
    coatShade: 0x733d23,
    coatPatch: 0xf4eee4,
    coatAccent: 0x62311b,
    mane: 0x4a2f22,
    maneHighlight: 0x684534,
    muzzle: 0xd9bca0,
    hoof: 0x453833,
    seed: 11,
  },
  bay: {
    id: 'bay',
    label: 'Blood Bay',
    group: 'classic',
    pattern: 'solid',
    faceMarking: 'star',
    coatMain: 0x843b24,
    coatShade: 0x622918,
    coatPatch: 0xf5efe6,
    coatAccent: 0x4b2419,
    mane: 0x453c3a,
    maneHighlight: 0x615652,
    muzzle: 0xa97f68,
    hoof: 0x443c39,
    seed: 23,
  },
  buckskin: {
    id: 'buckskin',
    label: 'Mustang Buckskin (Dun)',
    group: 'classic',
    pattern: 'dun_stripe',
    faceMarking: 'stripe',
    coatMain: 0xc29359,
    coatShade: 0x9b6f3d,
    coatPatch: 0xf6f0e4,
    coatAccent: 0x573d28,
    mane: 0x483c36,
    maneHighlight: 0x66564e,
    muzzle: 0xdfc9ae,
    hoof: 0x453b36,
    seed: 37,
  },
  palomino: {
    id: 'palomino',
    label: 'Golden Palomino',
    group: 'classic',
    pattern: 'solid',
    faceMarking: 'blaze',
    coatMain: 0xd19f54,
    coatShade: 0xb17f3a,
    coatPatch: 0xfaf4ea,
    coatAccent: 0x9b6b2b,
    mane: 0xeadcc2,
    maneHighlight: 0xf8f1e2,
    muzzle: 0xe9d3b6,
    hoof: 0x5b4a3a,
    seed: 41,
  },
  cremello: {
    id: 'cremello',
    label: 'Ivory Cremello',
    group: 'classic',
    pattern: 'solid',
    faceMarking: 'none',
    coatMain: 0xe6dcc8,
    coatShade: 0xcfc1a7,
    coatPatch: 0xf8f4ec,
    coatAccent: 0xbfa98a,
    mane: 0xf3ead8,
    maneHighlight: 0xffffff,
    muzzle: 0xdfc3b2,
    hoof: 0x8b755d,
    seed: 53,
  },
  grulla: {
    id: 'grulla',
    label: 'Silver Grulla (Dun Stripe)',
    group: 'classic',
    pattern: 'dun_stripe',
    faceMarking: 'star',
    coatMain: 0x908d86,
    coatShade: 0x706d66,
    coatPatch: 0xedeae3,
    coatAccent: 0x4c4a46,
    mane: 0x4a4946,
    maneHighlight: 0x696864,
    muzzle: 0xb1aca4,
    hoof: 0x484644,
    seed: 67,
  },
  dappleGray: {
    id: 'dappleGray',
    label: 'Dapple Grey',
    group: 'patterned',
    pattern: 'dapple',
    faceMarking: 'none',
    coatMain: 0x9da3ab,
    coatShade: 0x737983,
    coatPatch: 0xdde1e7,
    coatAccent: 0x5c616b,
    mane: 0x545963,
    maneHighlight: 0x7e8591,
    muzzle: 0xd0d4da,
    hoof: 0x484b52,
    seed: 79,
  },
  pintoTobiano: {
    id: 'pintoTobiano',
    label: 'Tobiano Paint (Chestnut & White)',
    group: 'patterned',
    pattern: 'tobiano',
    faceMarking: 'blaze',
    coatMain: 0x8f4b2c,
    coatShade: 0x6e361c,
    coatPatch: 0xf3eee6,
    coatAccent: 0x562914,
    mane: 0x4c2f21,
    maneHighlight: 0xe8e0d4,
    muzzle: 0xdfbda1,
    hoof: 0x4b3b32,
    seed: 97,
  },
  pintoPiebald: {
    id: 'pintoPiebald',
    label: 'Charcoal Piebald (Dark Grey & White)',
    group: 'patterned',
    pattern: 'tobiano',
    faceMarking: 'star',
    coatMain: 0x585d66,
    coatShade: 0x454a52,
    coatPatch: 0xf2f0ec,
    coatAccent: 0x3e424a,
    mane: 0x464a52,
    maneHighlight: 0xdcd9d3,
    muzzle: 0x959290,
    hoof: 0x464950,
    seed: 113,
  },
  pintoOvero: {
    id: 'pintoOvero',
    label: 'Frame Overo (Buckskin & White)',
    group: 'patterned',
    pattern: 'overo',
    faceMarking: 'bald',
    coatMain: 0xb78246,
    coatShade: 0x8f612f,
    coatPatch: 0xf5f0e7,
    coatAccent: 0x6d4720,
    mane: 0x4b3629,
    maneHighlight: 0x6b4f3d,
    muzzle: 0xf0e4d6,
    hoof: 0x4c3f34,
    seed: 131,
  },
  appaloosaBlanket: {
    id: 'appaloosaBlanket',
    label: 'Appaloosa Spotted Blanket',
    group: 'patterned',
    pattern: 'appaloosa_blanket',
    faceMarking: 'stripe',
    coatMain: 0x84482d,
    coatShade: 0x64341f,
    coatPatch: 0xf2ece2,
    coatAccent: 0x562e1d,
    mane: 0x4c2e21,
    maneHighlight: 0x6e4a39,
    muzzle: 0xc9a58c,
    hoof: 0x4c3c31,
    seed: 149,
  },
  appaloosaLeopard: {
    id: 'appaloosaLeopard',
    label: 'Leopard Appaloosa',
    group: 'patterned',
    pattern: 'appaloosa_leopard',
    faceMarking: 'none',
    coatMain: 0xefe9df,
    coatShade: 0xd5ccbe,
    coatPatch: 0x593d30,
    coatAccent: 0x765140,
    mane: 0x594438,
    maneHighlight: 0xd8cec0,
    muzzle: 0xcab6a8,
    hoof: 0x57483e,
    seed: 167,
  },
  strawberryRoan: {
    id: 'strawberryRoan',
    label: 'Strawberry Roan',
    group: 'patterned',
    pattern: 'roan',
    faceMarking: 'blaze',
    coatMain: 0x9b4d38,
    coatShade: 0x773625,
    coatPatch: 0xefe5de,
    coatAccent: 0x682b1c,
    mane: 0x583024,
    maneHighlight: 0xb98d7c,
    muzzle: 0xd4a993,
    hoof: 0x48352e,
    seed: 191,
  },
  blueRoan: {
    id: 'blueRoan',
    label: 'Blue Roan',
    group: 'patterned',
    pattern: 'roan',
    faceMarking: 'star',
    coatMain: 0x5e6674,
    coatShade: 0x484f5c,
    coatPatch: 0xd2d8e3,
    coatAccent: 0x414752,
    mane: 0x464c57,
    maneHighlight: 0x727b8c,
    muzzle: 0x868c98,
    hoof: 0x444850,
    seed: 211,
  },
};

export const HORSE_HAIR_COLORS: Record<
  HorseHairColorId,
  { label: string; main: number; highlight: number } | { label: string; match: true }
> = {
  match: { label: 'Match Coat', match: true },
  charcoal: { label: 'Dark Charcoal Grey', main: 0x484c54, highlight: 0x696f7a },
  espresso: { label: 'Dark Espresso', main: 0x4e3326, highlight: 0x6e4c3b },
  chestnut: { label: 'Chestnut Brown', main: 0x6e3924, highlight: 0x965134 },
  copper: { label: 'Copper Red', main: 0x8f3e21, highlight: 0xb85834 },
  flaxen: { label: 'Flaxen Cream', main: 0xdfcfb2, highlight: 0xf4ead8 },
  blonde: { label: 'Golden Blonde', main: 0xc9a058, highlight: 0xe6c47e },
  silver: { label: 'Silver White', main: 0xcfd4dc, highlight: 0xf3f5f8 },
};

export const DEFAULT_HORSE_TACK: HorseTackConfig = {
  saddleStyle: 'frontier',
  hornStyle: 'classic',
  stirrupStyle: 'brass',
  blanketStyle: 'navajo_red',
  saddlebagStyle: 'none',
  bedrollStyle: 'none',
  bridleStyle: 'classic',
  breastcollar: true,
  lantern: false,
};

export const DEFAULT_HORSE_HAIR: HorseHairConfig = {
  maneStyle: 'flowing',
  tailStyle: 'natural',
  hairColor: 'match',
};

export function resolveHairPalette(
  coat: CoatPalette,
  hairColor: HorseHairColorId
): { main: number; highlight: number } {
  const entry = HORSE_HAIR_COLORS[hairColor];
  if (!entry || 'match' in entry) {
    return { main: coat.mane, highlight: coat.maneHighlight };
  }
  return { main: entry.main, highlight: entry.highlight };
}

/* ═══════════════════════ 3. GENERATOR TEKSTUR PROSEDURAL COAT 512×512 ═══════════════════════ */

function hexCss(hex: number, alpha = 1): string {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return alpha >= 0.999 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Gambar bentuk poligon organik mulus dengan pembungkus seamless X (`x`, `x - W`, `x + W`). */
function drawWrappedBlob(
  ctx: CanvasRenderingContext2D,
  W: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  seed: number,
  color: string,
  jag = 0.24
) {
  const rng = makeRng(seed);
  const pts = 18;
  const radii: number[] = [];
  for (let i = 0; i < pts; i++) {
    radii.push(1 + (rng() * 2 - 1) * jag);
  }
  // Smooth neighbors once
  const sm = radii.map((_, i) => {
    const a = radii[(i - 1 + pts) % pts];
    const b = radii[i];
    const c = radii[(i + 1) % pts];
    return a * 0.25 + b * 0.5 + c * 0.25;
  });

  ctx.fillStyle = color;
  for (const dx of [-W, 0, W]) {
    ctx.save();
    ctx.translate(cx + dx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i <= pts; i++) {
      const i0 = i % pts;
      const i1 = (i + 1) % pts;
      const a0 = (i0 / pts) * Math.PI * 2;
      const a1 = (i1 / pts) * Math.PI * 2;
      const x0 = Math.cos(a0) * rx * sm[i0];
      const y0 = Math.sin(a0) * ry * sm[i0];
      const x1 = Math.cos(a1) * rx * sm[i1];
      const y1 = Math.sin(a1) * ry * sm[i1];
      const mx = (x0 + x1) * 0.5;
      const my = (y0 + y1) * 0.5;
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.quadraticCurveTo(x0, y0, mx, my);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** Base shading belly (u_tex = 0.5) & dorsal spine (u_tex = 0/1) pada kanvas 512×512. */
function paintCoatBaseGradient(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  pal: CoatPalette,
  isNeck = false
) {
  // Base horizontal gradient: x=0 & x=W (top spine / mane crest) -> coatMain; x=W*0.5 (belly / throat) -> coatShade
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0.0, hexCss(pal.coatMain));
  grad.addColorStop(0.28, hexCss(pal.coatMain));
  grad.addColorStop(0.5, hexCss(pal.coatShade));
  grad.addColorStop(0.72, hexCss(pal.coatMain));
  grad.addColorStop(1.0, hexCss(pal.coatMain));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle hair directional sheen streaks (very gentle so toon style remains clean)
  const rng = makeRng(pal.seed * (isNeck ? 17 : 7));
  for (let i = 0; i < 160; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const len = 14 + rng() * 28;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(x, y, 2.5, len);
  }
}

function buildBodyCoatTexture(pal: CoatPalette): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  // Barrel UV mapping (flipY=true):
  //   x=0 & x=W -> Top spine (+Y)
  //   x=W*0.25  -> Left flank (+X)
  //   x=W*0.50  -> Belly (-Y)
  //   x=W*0.75  -> Right flank (-X)
  //   y=0       -> Chest / Front (u=1)
  //   y=H       -> Croup / Rear (u=0)
  paintCoatBaseGradient(g, W, H, pal, false);
  const rng = makeRng(pal.seed * 101 + 5);

  if (pal.pattern === 'dun_stripe') {
    // Primitive Dun Dorsal Stripe tegas di sepanjang tulang punggung (x=0 dan x=W) + shoulder bar tipis!
    const stripeW = 19;
    g.fillStyle = hexCss(pal.coatAccent, 0.86);
    g.fillRect(0, 0, stripeW, H);
    g.fillRect(W - stripeW, 0, stripeW, H);
    // Soft feather edges
    const edgeL = g.createLinearGradient(stripeW, 0, stripeW + 18, 0);
    edgeL.addColorStop(0, hexCss(pal.coatAccent, 0.45));
    edgeL.addColorStop(1, hexCss(pal.coatAccent, 0));
    g.fillStyle = edgeL;
    g.fillRect(stripeW, 0, 18, H);
    const edgeR = g.createLinearGradient(W - stripeW - 18, 0, W - stripeW, 0);
    edgeR.addColorStop(0, hexCss(pal.coatAccent, 0));
    edgeR.addColorStop(1, hexCss(pal.coatAccent, 0.45));
    g.fillStyle = edgeR;
    g.fillRect(W - stripeW - 18, 0, 18, H);

    // Shoulder cross-bar khas kuda Mustang Dun / Grulla
    drawWrappedBlob(g, W, W * 0.14, H * 0.24, 52, 16, 0.15, pal.seed + 2, hexCss(pal.coatAccent, 0.34), 0.14);
    drawWrappedBlob(g, W, W * 0.86, H * 0.24, 52, 16, -0.15, pal.seed + 3, hexCss(pal.coatAccent, 0.34), 0.14);
  } else if (pal.pattern === 'dapple') {
    // Dapple Grey realistis: latar agak lebih gelap di hindquarters, penuh cincin dapple terang-lembut!
    const rearDark = g.createLinearGradient(0, H * 0.35, 0, H);
    rearDark.addColorStop(0, hexCss(pal.coatAccent, 0));
    rearDark.addColorStop(1, hexCss(pal.coatAccent, 0.48));
    g.fillStyle = rearDark;
    g.fillRect(0, H * 0.35, W, H * 0.65);

    for (let i = 0; i < 115; i++) {
      const cx = rng() * W;
      const cy = H * (0.08 + rng() * 0.86);
      const r = 11 + rng() * 19;
      // Outer subtle dark halo + inner bright soft dapple
      for (const dx of [-W, 0, W]) {
        const rg = g.createRadialGradient(cx + dx, cy, r * 0.12, cx + dx, cy, r);
        rg.addColorStop(0, hexCss(pal.coatPatch, 0.62));
        rg.addColorStop(0.68, hexCss(pal.coatPatch, 0.28));
        rg.addColorStop(0.88, hexCss(pal.coatAccent, 0.24));
        rg.addColorStop(1, hexCss(pal.coatAccent, 0));
        g.fillStyle = rg;
        g.beginPath();
        g.arc(cx + dx, cy, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  } else if (pal.pattern === 'tobiano') {
    // Tobiano Paint (Pinto): bercak putih besar tegas melintasi punggung, bahu, perut & panggul secara asimetris!
    const patchCol = hexCss(pal.coatPatch);
    // Patch besar bahu-kiri melintas ke punggung atas
    drawWrappedBlob(g, W, W * 0.12, H * 0.32, 92, 108, 0.22, pal.seed + 11, patchCol, 0.24);
    // Patch panggul kanan & croup
    drawWrappedBlob(g, W, W * 0.82, H * 0.72, 105, 118, -0.18, pal.seed + 29, patchCol, 0.26);
    // Patch perut & flank kiri bawah
    drawWrappedBlob(g, W, W * 0.36, H * 0.66, 86, 94, 0.35, pal.seed + 43, patchCol, 0.24);
    // Patch dada depan samping
    drawWrappedBlob(g, W, W * 0.68, H * 0.18, 72, 68, -0.25, pal.seed + 59, patchCol, 0.22);
    // Beberapa pulau kecil di dekat tepi patch agar natural seperti cat bulu kuda asli
    drawWrappedBlob(g, W, W * 0.24, H * 0.48, 28, 32, 0.4, pal.seed + 71, patchCol, 0.28);
    drawWrappedBlob(g, W, W * 0.72, H * 0.52, 32, 26, -0.3, pal.seed + 83, patchCol, 0.28);
  } else if (pal.pattern === 'overo') {
    // Frame Overo: garis punggung gelap utuh, sementara kedua flank samping memiliki corak putih bergerigi dramatis!
    const patchCol = hexCss(pal.coatPatch);
    drawWrappedBlob(g, W, W * 0.27, H * 0.44, 62, 128, 0.12, pal.seed + 13, patchCol, 0.34);
    drawWrappedBlob(g, W, W * 0.31, H * 0.72, 48, 66, -0.22, pal.seed + 19, patchCol, 0.32);
    drawWrappedBlob(g, W, W * 0.74, H * 0.52, 66, 136, -0.14, pal.seed + 31, patchCol, 0.34);
    drawWrappedBlob(g, W, W * 0.70, H * 0.24, 42, 58, 0.28, pal.seed + 47, patchCol, 0.30);
  } else if (pal.pattern === 'appaloosa_blanket') {
    // Appaloosa Blanket: bagian belakang (croup + panggul, y = 0.50*H .. H) berselimut putih berbintik gelap!
    const blanketTop = H * 0.48;
    // Transisi tepi selimut organik bergelombang
    g.fillStyle = hexCss(pal.coatPatch);
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) {
      const wave =
        Math.sin((x / W) * Math.PI * 2) * 28 +
        Math.sin((x / W) * Math.PI * 6 + 0.8) * 14 +
        Math.cos((x / W) * Math.PI * 10) * 7;
      // Selimut lebih maju di punggung (x=0, W) daripada perut (x=W/2)
      const bellyDip = Math.cos((x / W) * Math.PI * 2) * 44;
      const y = blanketTop - bellyDip + wave;
      g.lineTo(x, y);
    }
    g.lineTo(W, H);
    g.closePath();
    g.fill();

    // Bintik roan halus di perbatasan selimut
    for (let i = 0; i < 95; i++) {
      const x = rng() * W;
      const bellyDip = Math.cos((x / W) * Math.PI * 2) * 44;
      const y = blanketTop - bellyDip + (rng() * 2 - 1) * 46;
      const r = 2.5 + rng() * 5.5;
      g.fillStyle = hexCss(pal.coatPatch, 0.72);
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }

    // Bintik Leopard gelap khas Appaloosa tersebar di seluruh area selimut putih!
    for (let i = 0; i < 68; i++) {
      const x = rng() * W;
      const bellyDip = Math.cos((x / W) * Math.PI * 2) * 40;
      const minY = blanketTop - bellyDip + 16;
      const y = minY + rng() * Math.max(20, H - minY - 10);
      const rx = 6 + rng() * 14;
      const ry = 7 + rng() * 16;
      drawWrappedBlob(g, W, x, y, rx, ry, rng() * Math.PI, pal.seed + i * 7, hexCss(pal.coatAccent), 0.22);
    }
  } else if (pal.pattern === 'appaloosa_leopard') {
    // Leopard Appaloosa: bulu putih-gading penuh bintik organik cokelat/hitam di seluruh badan!
    for (let i = 0; i < 115; i++) {
      const x = rng() * W;
      const y = H * (0.04 + rng() * 0.92);
      const rx = 7 + rng() * 15;
      const ry = 8 + rng() * 17;
      const col = rng() > 0.22 ? hexCss(pal.coatPatch) : hexCss(pal.coatAccent);
      drawWrappedBlob(g, W, x, y, rx, ry, rng() * Math.PI, pal.seed + i * 11, col, 0.24);
    }
  } else if (pal.pattern === 'roan') {
    // Strawberry / Blue Roan: bulu badan dipenuhi frosted speckling putih/perak padat (punggung & dada sedikit lebih pekat!)
    for (let i = 0; i < 1400; i++) {
      const x = rng() * W;
      const y = H * (0.06 + rng() * 0.90);
      const density = 0.24 + rng() * 0.34;
      const rw = 2 + rng() * 4.5;
      const rh = 3 + rng() * 7;
      g.fillStyle = hexCss(pal.coatPatch, density);
      g.fillRect(x, y, rw, rh);
    }
    // Tambahan bercak roan halus (corn spots) agar tekstur kaya dari kejauhan!
    for (let i = 0; i < 60; i++) {
      const x = rng() * W;
      const y = H * (0.1 + rng() * 0.82);
      drawWrappedBlob(g, W, x, y, 10 + rng() * 14, 12 + rng() * 16, rng() * 3, pal.seed + i * 5, hexCss(pal.coatPatch, 0.22), 0.2);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildNeckCoatTexture(pal: CoatPalette): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  paintCoatBaseGradient(g, W, H, pal, true);
  const rng = makeRng(pal.seed * 137 + 9);

  if (pal.pattern === 'dun_stripe') {
    g.fillStyle = hexCss(pal.coatAccent, 0.8);
    g.fillRect(0, 0, 18, H);
    g.fillRect(W - 18, 0, 18, H);
  } else if (pal.pattern === 'dapple') {
    for (let i = 0; i < 48; i++) {
      const cx = rng() * W;
      const cy = H * (0.12 + rng() * 0.8);
      const r = 10 + rng() * 15;
      for (const dx of [-W, 0, W]) {
        const rg = g.createRadialGradient(cx + dx, cy, r * 0.1, cx + dx, cy, r);
        rg.addColorStop(0, hexCss(pal.coatPatch, 0.52));
        rg.addColorStop(1, hexCss(pal.coatPatch, 0));
        g.fillStyle = rg;
        g.beginPath();
        g.arc(cx + dx, cy, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  } else if (pal.pattern === 'tobiano') {
    // Bercak putih pinto merambat ke pangkal leher!
    drawWrappedBlob(g, W, W * 0.22, H * 0.72, 92, 98, 0.2, pal.seed + 301, hexCss(pal.coatPatch), 0.25);
    drawWrappedBlob(g, W, W * 0.78, H * 0.54, 72, 84, -0.25, pal.seed + 307, hexCss(pal.coatPatch), 0.24);
  } else if (pal.pattern === 'overo') {
    drawWrappedBlob(g, W, W * 0.30, H * 0.62, 52, 76, 0.18, pal.seed + 313, hexCss(pal.coatPatch), 0.30);
  } else if (pal.pattern === 'appaloosa_leopard') {
    for (let i = 0; i < 46; i++) {
      const x = rng() * W;
      const y = H * (0.08 + rng() * 0.86);
      drawWrappedBlob(g, W, x, y, 7 + rng() * 12, 8 + rng() * 14, rng() * 3, pal.seed + 400 + i, hexCss(pal.coatPatch), 0.22);
    }
  } else if (pal.pattern === 'roan') {
    for (let i = 0; i < 750; i++) {
      const x = rng() * W;
      const y = H * (0.14 + rng() * 0.82);
      g.fillStyle = hexCss(pal.coatPatch, 0.20 + rng() * 0.28);
      g.fillRect(x, y, 2 + rng() * 4, 3 + rng() * 6);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildHeadCoatTexture(pal: CoatPalette): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  // Head UV mapping (flipY=true):
  //   x=0 & x=W -> Top center of forehead & nasal bridge (+Y)
  //   x=W*0.5   -> Under jaw (-Y)
  //   y=0       -> Tip of muzzle (u=1)
  //   y=H       -> Back of poll (u=0)
  paintCoatBaseGradient(g, W, H, pal, false);
  const rng = makeRng(pal.seed * 199 + 3);

  // Leopard spots on cheeks/forehead for Leopard Appaloosa
  if (pal.pattern === 'appaloosa_leopard') {
    for (let i = 0; i < 30; i++) {
      const x = rng() * W;
      const y = H * (0.34 + rng() * 0.62);
      drawWrappedBlob(g, W, x, y, 6 + rng() * 10, 7 + rng() * 12, rng() * 3, pal.seed + 600 + i, hexCss(pal.coatPatch), 0.22);
    }
  }

  // Moncong (Muzzle) lembut di area u = 0.66..1.0 -> y = 0 .. H*0.34
  const muzzleGrad = g.createLinearGradient(0, H * 0.20, 0, H * 0.40);
  muzzleGrad.addColorStop(0, hexCss(pal.muzzle));
  muzzleGrad.addColorStop(0.58, hexCss(pal.muzzle));
  muzzleGrad.addColorStop(1, hexCss(pal.muzzle, 0));
  g.fillStyle = muzzleGrad;
  g.fillRect(0, 0, W, H * 0.40);

  // Corak wajah putih autentik (Star / Stripe / Blaze / Bald Face) tepat di garis tengah dahi (x=0 & x=W)
  const whiteCol = '#f6f2eb';
  const drawFaceBand = (yTop: number, yBot: number, halfWTop: number, halfWBot: number) => {
    g.fillStyle = whiteCol;
    for (const cx of [0, W]) {
      g.beginPath();
      g.moveTo(cx - halfWTop, yTop);
      g.lineTo(cx + halfWTop, yTop);
      g.lineTo(cx + halfWBot, yBot);
      g.lineTo(cx - halfWBot, yBot);
      g.closePath();
      g.fill();
    }
  };

  if (pal.faceMarking === 'star') {
    drawWrappedBlob(g, W, 0, H * 0.63, 24, 28, 0, pal.seed + 701, whiteCol, 0.22);
  } else if (pal.faceMarking === 'stripe') {
    drawFaceBand(H * 0.24, H * 0.66, 12, 16);
    drawWrappedBlob(g, W, 0, H * 0.66, 18, 22, 0, pal.seed + 709, whiteCol, 0.18);
  } else if (pal.faceMarking === 'blaze') {
    drawFaceBand(H * 0.16, H * 0.69, 26, 36);
    drawWrappedBlob(g, W, 0, H * 0.69, 36, 26, 0, pal.seed + 719, whiteCol, 0.18);
  } else if (pal.faceMarking === 'bald') {
    drawFaceBand(H * 0.04, H * 0.74, 86, 72);
    drawWrappedBlob(g, W, 0, H * 0.72, 74, 34, 0, pal.seed + 733, whiteCol, 0.22);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const coatTextureCache = new Map<
  HorseCoatId,
  { bodyTex: THREE.CanvasTexture; neckTex: THREE.CanvasTexture; headTex: THREE.CanvasTexture }
>();

export function getHorseCoatTextures(coatId: HorseCoatId) {
  let cached = coatTextureCache.get(coatId);
  if (!cached) {
    const pal = HORSE_COATS[coatId] ?? HORSE_COATS.chestnut;
    cached = {
      bodyTex: buildBodyCoatTexture(pal),
      neckTex: buildNeckCoatTexture(pal),
      headTex: buildHeadCoatTexture(pal),
    };
    coatTextureCache.set(coatId, cached);
  }
  return cached;
}

/* ═══════════════════════ 4. GENERATOR TEKSTUR KAIN PELANA & BEDROLL ═══════════════════════ */

const blanketTexCache = new Map<HorseBlanketStyle, THREE.CanvasTexture>();

export function getBlanketTexture(style: HorseBlanketStyle): THREE.CanvasTexture {
  const key = style === 'none' ? 'navajo_red' : style;
  let tex = blanketTexCache.get(key);
  if (tex) return tex;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;

  const drawDiamond = (cx: number, cy: number, rx: number, ry: number, stroke: string, lw: number) => {
    g.beginPath();
    g.moveTo(cx, cy - ry);
    g.lineTo(cx + rx, cy);
    g.lineTo(cx, cy + ry);
    g.lineTo(cx - rx, cy);
    g.closePath();
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  };

  const addWeave = (darkAlpha = 0.05) => {
    for (let y = 0; y < 512; y += 4) {
      g.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.045)' : `rgba(0,0,0,${darkAlpha})`;
      g.fillRect(0, y, 512, 2);
    }
  };

  if (key === 'navajo_red') {
    g.fillStyle = '#923028';
    g.fillRect(0, 0, 512, 512);
    addWeave(0.06);
    g.strokeStyle = '#e8cfab';
    g.lineWidth = 9;
    g.strokeRect(22, 22, 468, 468);
    g.strokeStyle = '#b97b66';
    g.lineWidth = 4;
    g.strokeRect(36, 36, 440, 440);
    for (const cx of [74, 438]) {
      for (const cy of [90, 175, 260, 345, 422]) {
        drawDiamond(cx, cy, 24, 18, '#ead2af', 6);
        drawDiamond(cx, cy, 10, 7, '#f5e4ca', 3.5);
      }
    }
  } else if (key === 'turquoise_stripe') {
    g.fillStyle = '#1f6e73';
    g.fillRect(0, 0, 512, 512);
    addWeave(0.05);
    const stripes: Array<[number, number, string]> = [
      [48, 22, '#efe3ce'],
      [78, 12, '#b8462c'],
      [98, 8, '#464d54'],
      [406, 8, '#464d54'],
      [422, 12, '#b8462c'],
      [442, 22, '#efe3ce'],
    ];
    for (const [x, w, col] of stripes) {
      g.fillStyle = col;
      g.fillRect(x, 0, w, 512);
    }
    for (const cx of [145, 367]) {
      for (const cy of [95, 195, 295, 395]) {
        drawDiamond(cx, cy, 18, 24, '#efe3ce', 5);
      }
    }
  } else if (key === 'ochre_sun') {
    g.fillStyle = '#b97a2d';
    g.fillRect(0, 0, 512, 512);
    addWeave(0.055);
    g.fillStyle = '#4c433d';
    g.fillRect(24, 0, 18, 512);
    g.fillRect(470, 0, 18, 512);
    g.fillStyle = '#efe0c2';
    g.fillRect(50, 0, 8, 512);
    g.fillRect(454, 0, 8, 512);
    for (const cx of [96, 416]) {
      for (const cy of [84, 170, 256, 342, 428]) {
        drawDiamond(cx, cy, 26, 22, '#4c433d', 6);
        drawDiamond(cx, cy, 12, 10, '#f4e6cb', 4);
      }
    }
  } else if (key === 'cavalry_blue') {
    g.fillStyle = '#243a56';
    g.fillRect(0, 0, 512, 512);
    addWeave(0.06);
    g.strokeStyle = '#d9b24c';
    g.lineWidth = 14;
    g.strokeRect(24, 24, 464, 464);
    g.strokeStyle = '#d9b24c';
    g.lineWidth = 4;
    g.strokeRect(46, 46, 420, 420);
  } else {
    // sheepskin fleece pad
    g.fillStyle = '#ebe2d0';
    g.fillRect(0, 0, 512, 512);
    const rng = makeRng(808);
    for (let i = 0; i < 600; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const r = 4 + rng() * 9;
      g.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(150,132,108,0.14)';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = '#c8b89d';
    g.lineWidth = 10;
    g.strokeRect(14, 14, 484, 484);
  }

  tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  blanketTexCache.set(key, tex);
  return tex;
}

const bedrollTexCache = new Map<HorseBedrollStyle, THREE.CanvasTexture>();

export function getBedrollTexture(style: HorseBedrollStyle): THREE.CanvasTexture {
  const key = style === 'none' ? 'canvas' : style;
  let tex = bedrollTexCache.get(key);
  if (tex) return tex;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;

  if (key === 'plaid_red') {
    g.fillStyle = '#8b2622';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#483b38';
    for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 10, 256);
    for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 256, 10);
    g.fillStyle = '#e7d2ad';
    for (let x = 14; x < 256; x += 32) g.fillRect(x, 0, 3, 256);
    for (let y = 14; y < 256; y += 32) g.fillRect(0, y, 256, 3);
  } else if (key === 'oilskin') {
    g.fillStyle = '#4e564d';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 6) {
      g.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
      g.fillRect(0, y, 256, 3);
    }
  } else if (key === 'pelt') {
    g.fillStyle = '#6c5848';
    g.fillRect(0, 0, 256, 256);
    const rng = makeRng(919);
    for (let i = 0; i < 420; i++) {
      g.fillStyle = rng() > 0.5 ? '#46372c' : '#968270';
      g.fillRect(rng() * 256, rng() * 256, 3 + rng() * 5, 10 + rng() * 16);
    }
  } else {
    // canvas
    g.fillStyle = '#b99f78';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      g.fillStyle = y % 8 === 0 ? 'rgba(255,250,238,0.08)' : 'rgba(60,42,20,0.07)';
      g.fillRect(0, y, 256, 2);
    }
  }

  tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  bedrollTexCache.set(key, tex);
  return tex;
}
