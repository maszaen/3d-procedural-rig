/**
 * nucleonTextures.ts — Suite Tekstur Prosedural PBR & Atlas 150 Billboard Unik
 * untuk Dunia Terbuka Siang Hari `nucleon_metro`.
 *
 * Seluruh tekstur di-cache secara deterministik berdasarkan kunci dan memiliki pasangan bump map
 * atau detail mikro permukaan sehingga tidak ada satu pun mesh polos tanpa tekstur.
 */
import * as THREE from 'three';

type DrawFn = (g: CanvasRenderingContext2D, w: number, h: number, rnd: () => number) => void;

const TEX_CACHE = new Map<string, THREE.Texture>();

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function hexRgba(c: number, a = 1): string {
  const r = (c >> 16) & 255;
  const g = (c >> 8) & 255;
  const b = c & 255;
  return a >= 0.999 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

function shadeHex(c: number, mul: number, add = 0, a = 1): string {
  const r = Math.max(0, Math.min(255, Math.round(((c >> 16) & 255) * mul + add)));
  const g = Math.max(0, Math.min(255, Math.round(((c >> 8) & 255) * mul + add)));
  const b = Math.max(0, Math.min(255, Math.round((c & 255) * mul + add)));
  return a >= 0.999 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

function cachedCanvasTex(
  key: string,
  w: number,
  h: number,
  draw: DrawFn,
  opts: { srgb?: boolean; wrapS?: THREE.Wrapping; wrapT?: THREE.Wrapping; aniso?: number } = {}
): THREE.Texture {
  const hit = TEX_CACHE.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h, makeRng(hashStr(key)));
  const tex = new THREE.CanvasTexture(c);
  if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = opts.wrapS ?? THREE.RepeatWrapping;
  tex.wrapT = opts.wrapT ?? THREE.RepeatWrapping;
  tex.anisotropy = opts.aniso ?? 4;
  TEX_CACHE.set(key, tex);
  return tex;
}

function addAggregateNoise(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  rnd: () => number,
  count: number,
  colors: string[],
  maxSize = 2.4
) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[Math.floor(rnd() * colors.length)];
    const s = 0.7 + rnd() * maxSize;
    g.fillRect(rnd() * w, rnd() * h, s, s);
  }
}

export interface NwMatOpts {
  rough?: number;
  metal?: number;
  bump?: THREE.Texture;
  bumpScale?: number;
  repeat?: [number, number];
  side?: THREE.Side;
  color?: number;
  transparent?: boolean;
  opacity?: number;
  emissive?: number;
  emissiveIntensity?: number;
  emissiveMap?: THREE.Texture;
  depthWrite?: boolean;
  polygonOffset?: boolean;
  polygonOffsetFactor?: number;
}

export function nwTexMat(map: THREE.Texture, o: NwMatOpts = {}): THREE.MeshStandardMaterial {
  let m = map;
  if (o.repeat) {
    m = map.clone();
    m.repeat.set(o.repeat[0], o.repeat[1]);
    m.needsUpdate = true;
  }
  let b = o.bump;
  if (b && o.repeat) {
    b = b.clone();
    b.repeat.set(o.repeat[0], o.repeat[1]);
    b.needsUpdate = true;
  }
  const mat = new THREE.MeshStandardMaterial({
    map: m,
    color: o.color ?? 0xffffff,
    roughness: o.rough ?? 0.75,
    metalness: o.metal ?? 0.1,
    bumpMap: b,
    bumpScale: o.bumpScale ?? 0.5,
    side: o.side ?? THREE.FrontSide,
    transparent: o.transparent ?? false,
    opacity: o.opacity ?? 1,
    emissive: o.emissive ?? 0x000000,
    emissiveIntensity: o.emissiveIntensity ?? 0,
    emissiveMap: o.emissiveMap,
    depthWrite: o.depthWrite ?? true,
  });
  if (o.polygonOffset) {
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = o.polygonOffsetFactor ?? -1;
    mat.polygonOffsetUnits = o.polygonOffsetFactor ?? -1;
  }
  return mat;
}

/* ═══════════════════════ 1. Jalan Tol, Jalan Kota, Trotoar & Bandara ═══════════════════════ */

/** Aspal jalan tol 3-lajur satu arah (u = melintang lebar jalur, v = memanjang jalan). */
export function highwayAsphaltTex(): THREE.Texture {
  return cachedCanvasTex('nw_hwy_asphalt', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#333840';
    g.fillRect(0, 0, w, h);
    // Jejak ban tipis pada 3 lajur
    for (const cx of [0.22, 0.5, 0.78]) {
      for (const off of [-0.045, 0.045]) {
        const gr = g.createLinearGradient((cx + off - 0.03) * w, 0, (cx + off + 0.03) * w, 0);
        gr.addColorStop(0, 'rgba(20,22,26,0)');
        gr.addColorStop(0.5, 'rgba(20,22,26,0.22)');
        gr.addColorStop(1, 'rgba(20,22,26,0)');
        g.fillStyle = gr;
        g.fillRect((cx + off - 0.03) * w, 0, 0.06 * w, h);
      }
    }
    addAggregateNoise(g, w, h, rnd, 7000, ['rgba(255,255,255,0.06)', 'rgba(18,20,24,0.16)', 'rgba(110,115,125,0.07)'], 2.0);
    // Garis bahu kuning dalam & putih luar
    g.fillStyle = '#eab308';
    g.fillRect(w * 0.055, 0, w * 0.016, h);
    g.fillStyle = '#e5e7eb';
    g.fillRect(w * 0.93, 0, w * 0.016, h);
    // Marka putus-putus pembagi 3 lajur
    g.fillStyle = '#f1f5f9';
    for (let y = 24; y < h; y += 128) {
      g.fillRect(w * 0.355, y, w * 0.014, 68);
      g.fillRect(w * 0.635, y, w * 0.014, 68);
    }
  });
}

/** Aspal arteri / jalan kota (2 atau 4 lajur dua arah). */
export function urbanAvenueTex(lanes: 2 | 4 = 4): THREE.Texture {
  return cachedCanvasTex(`nw_urb_ave_${lanes}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#363b43';
    g.fillRect(0, 0, w, h);
    addAggregateNoise(g, w, h, rnd, 6500, ['rgba(255,255,255,0.055)', 'rgba(16,18,22,0.15)', 'rgba(95,100,110,0.07)'], 2.0);
    // Garis tengah kuning ganda
    g.fillStyle = '#eab308';
    g.fillRect(w * 0.482, 0, w * 0.013, h);
    g.fillRect(w * 0.505, 0, w * 0.013, h);
    // Tepi luar putih
    g.fillStyle = 'rgba(241,245,249,0.85)';
    g.fillRect(w * 0.04, 0, w * 0.014, h);
    g.fillRect(w * 0.946, 0, w * 0.014, h);
    if (lanes === 4) {
      g.fillStyle = '#e2e8f0';
      for (let y = 24; y < h; y += 128) {
        g.fillRect(w * 0.255, y, w * 0.013, 64);
        g.fillRect(w * 0.732, y, w * 0.013, 64);
      }
    }
  });
}

/** Jalan gunung aspal 2-lajur berkelok (u = melintang pita jalan). */
export function mountainAsphaltTex(): THREE.Texture {
  return cachedCanvasTex('nw_mtn_asphalt', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#3a3f46';
    g.fillRect(0, 0, w, h);
    addAggregateNoise(g, w, h, rnd, 6000, ['rgba(255,255,255,0.07)', 'rgba(20,22,26,0.18)', 'rgba(140,122,98,0.10)'], 2.2);
    // Tepian berdebu tipis
    for (const sx of [0, 1]) {
      const gr = g.createLinearGradient(sx ? w * 0.85 : 0, 0, sx ? w : w * 0.15, 0);
      gr.addColorStop(sx ? 0 : 1, 'rgba(130,115,92,0)');
      gr.addColorStop(sx ? 1 : 0, 'rgba(130,115,92,0.45)');
      g.fillStyle = gr;
      g.fillRect(sx ? w * 0.85 : 0, 0, w * 0.15, h);
    }
    // Marka tepi putih & tengah kuning putus-putus
    g.fillStyle = '#e5e7eb';
    g.fillRect(w * 0.09, 0, w * 0.018, h);
    g.fillRect(w * 0.892, 0, w * 0.018, h);
    g.fillStyle = '#facc15';
    for (let y = 20; y < h; y += 128) g.fillRect(w * 0.49, y, w * 0.02, 68);
  });
}

/** Aspal persimpangan & apron sambungan bersih tanpa marka tumpang tindih. */
export function intersectionAsphaltTex(): THREE.Texture {
  return cachedCanvasTex('nw_intersect_asphalt', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#343941';
    g.fillRect(0, 0, w, h);
    addAggregateNoise(g, w, h, rnd, 7500, ['rgba(255,255,255,0.055)', 'rgba(16,18,22,0.16)', 'rgba(95,100,110,0.07)'], 2.0);
  });
}

export function asphaltBumpTex(): THREE.Texture {
  return cachedCanvasTex(
    'nw_asphalt_bump',
    256,
    256,
    (g, w, h, rnd) => {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, w, h);
      addAggregateNoise(g, w, h, rnd, 5000, ['#666666', '#9a9a9a', '#595959', '#ababab'], 1.8);
    },
    { srgb: false }
  );
}

/** Trotoar beton kota dengan ubin sambungan bersih. */
export function sidewalkTileTex(seed = 11): THREE.Texture {
  return cachedCanvasTex(`nw_sidewalk_${seed}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#b4b1a9';
    g.fillRect(0, 0, w, h);
    const n = 4;
    const cell = w / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const tone = 0.94 + rnd() * 0.11;
        g.fillStyle = shadeHex(0xb8b5ad, tone);
        g.fillRect(c * cell + 2, r * cell + 2, cell - 4, cell - 4);
      }
    }
    addAggregateNoise(g, w, h, rnd, 2500, ['rgba(60,58,52,0.14)', 'rgba(245,244,240,0.16)'], 1.8);
    g.strokeStyle = 'rgba(55,54,50,0.42)';
    g.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      g.beginPath();
      g.moveTo(i * cell, 0);
      g.lineTo(i * cell, h);
      g.moveTo(0, i * cell);
      g.lineTo(w, i * cell);
      g.stroke();
    }
  });
}

/** Zebra cross penyeberangan kota. */
export function crosswalkPaverTex(): THREE.Texture {
  return cachedCanvasTex('nw_crosswalk', 256, 256, (g, w, h, rnd) => {
    g.fillStyle = '#333840';
    g.fillRect(0, 0, w, h);
    addAggregateNoise(g, w, h, rnd, 1600, ['rgba(255,255,255,0.06)', 'rgba(15,18,22,0.18)'], 1.6);
    g.fillStyle = '#f1f5f9';
    for (let x = 14; x < w; x += 48) {
      g.fillRect(x, 28, 24, h - 56);
    }
  });
}

/** Plaza granit / travertine mewah (untuk showroom, civic hall, dan halaman mansion). */
export function granitePlazaTex(baseHex = 0xc9c2b6, seed = 21): THREE.Texture {
  return cachedCanvasTex(`nw_granite_${baseHex}_${seed}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = hexRgba(baseHex);
    g.fillRect(0, 0, w, h);
    const cols = 4;
    const rows = 8;
    const cw = w / cols;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        g.fillStyle = shadeHex(baseHex, 0.9 + rnd() * 0.16);
        g.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }
    addAggregateNoise(g, w, h, rnd, 3000, ['rgba(45,42,38,0.12)', 'rgba(255,255,255,0.14)'], 1.6);
  });
}

export function paverBumpTex(): THREE.Texture {
  return cachedCanvasTex(
    'nw_paver_bump',
    256,
    256,
    (g, w, h, rnd) => {
      g.fillStyle = '#909090';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#303030';
      g.lineWidth = 4;
      for (let i = 0; i <= 4; i++) {
        const p = (i * w) / 4;
        g.beginPath();
        g.moveTo(p, 0);
        g.lineTo(p, h);
        g.moveTo(0, p);
        g.lineTo(w, p);
        g.stroke();
      }
      addAggregateNoise(g, w, h, rnd, 1500, ['#7a7a7a', '#a4a4a4'], 1.4);
    },
    { srgb: false }
  );
}

/** Aspal landasan pacu bandara (RWY) dengan garis tengah & jejak ban pendaratan. */
export function runwayAsphaltTex(): THREE.Texture {
  return cachedCanvasTex('nw_rwy_asphalt', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#2d323a';
    g.fillRect(0, 0, w, h);
    addAggregateNoise(g, w, h, rnd, 7000, ['rgba(255,255,255,0.06)', 'rgba(15,17,20,0.18)', 'rgba(85,90,98,0.08)'], 2.1);
    // Jejak karet roda pesawat tipis di zona tengah
    for (let i = 0; i < 45; i++) {
      g.fillStyle = `rgba(12,13,16,${0.12 + rnd() * 0.2})`;
      const x = w * (0.28 + rnd() * 0.44);
      g.fillRect(x, rnd() * h * 0.4, 3 + rnd() * 5, 45 + rnd() * 140);
    }
    // Garis tepi landasan putih
    g.fillStyle = '#f8fafc';
    g.fillRect(w * 0.04, 0, w * 0.02, h);
    g.fillRect(w * 0.94, 0, w * 0.02, h);
    // Garis tengah landasan putih tebal
    for (let y = 32; y < h; y += 170) g.fillRect(w * 0.484, y, w * 0.032, 95);
  });
}

/** Aspal taxiway bandara dengan garis tengah kuning berbingkai hitam. */
export function taxiwayAsphaltTex(): THREE.Texture {
  return cachedCanvasTex('nw_twy_asphalt', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#333841';
    g.fillRect(0, 0, w, h);
    addAggregateNoise(g, w, h, rnd, 6000, ['rgba(255,255,255,0.05)', 'rgba(18,20,24,0.16)'], 2.0);
    g.fillStyle = '#111827';
    g.fillRect(w * 0.466, 0, w * 0.068, h);
    g.fillStyle = '#facc15';
    g.fillRect(w * 0.478, 0, w * 0.044, h);
    // Garis bahu kuning ganda di tepi
    g.fillRect(w * 0.06, 0, w * 0.016, h);
    g.fillRect(w * 0.924, 0, w * 0.016, h);
  });
}

/** Pelat beton apron pesawat dengan garis parkir & sambungan ekspansi. */
export function apronConcreteSlabTex(): THREE.Texture {
  return cachedCanvasTex('nw_apron_concrete', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#aeb0ac';
    g.fillRect(0, 0, w, h);
    const n = 4;
    const s = w / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        g.fillStyle = shadeHex(0xb0b2ae, 0.93 + rnd() * 0.12);
        g.fillRect(c * s + 2, r * s + 2, s - 4, s - 4);
      }
    }
    addAggregateNoise(g, w, h, rnd, 3500, ['rgba(40,42,45,0.14)', 'rgba(240,242,244,0.12)'], 1.8);
    // Noda oli & ban apron tipis
    for (let i = 0; i < 8; i++) {
      const gr = g.createRadialGradient(rnd() * w, rnd() * h, 2, rnd() * w, rnd() * h, 20 + rnd() * 30);
      gr.addColorStop(0, 'rgba(35,35,38,0.18)');
      gr.addColorStop(1, 'rgba(35,35,38,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
    g.strokeStyle = 'rgba(42,44,48,0.48)';
    g.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      g.beginPath();
      g.moveTo(i * s, 0);
      g.lineTo(i * s, h);
      g.moveTo(0, i * s);
      g.lineTo(w, i * s);
      g.stroke();
    }
  });
}

/* ═══════════════════════ 2. 12+ Tekstur Fasad Gedung, Atap & Alam ═══════════════════════ */

const CURTAIN_PALETTES: Array<{ glassA: number; glassB: number; spandrel: number; mullion: number }> = [
  { glassA: 0x5c89ad, glassB: 0x2c4b68, spandrel: 0x3b4859, mullion: 0xc8d2dc },
  { glassA: 0x4b8a84, glassB: 0x1f4947, spandrel: 0x2e4547, mullion: 0xbcc8c8 },
  { glassA: 0x9b8b72, glassB: 0x4c4338, spandrel: 0x3b3530, mullion: 0xd4c8b4 },
  { glassA: 0x5f6b78, glassB: 0x272e36, spandrel: 0x1f242b, mullion: 0x9aa3ad },
  { glassA: 0x6ea4c4, glassB: 0x355c78, spandrel: 0x3f5568, mullion: 0xdbe5ee },
  { glassA: 0x446082, glassB: 0x1d2e45, spandrel: 0x243040, mullion: 0xaab6c4 },
  { glassA: 0x80878a, glassB: 0x3d4347, spandrel: 0x2e3336, mullion: 0xcfd4d8 },
  { glassA: 0x638570, glassB: 0x284035, spandrel: 0x313d36, mullion: 0xbec9c2 },
];

/** Dinding tirai kaca arsitektural siang hari dengan mullion, spandrel lantai, dan kedalaman interior. */
export function curtainWallTex(paletteIdx: number, seed = 100): THREE.Texture {
  const pal = CURTAIN_PALETTES[Math.abs(paletteIdx) % CURTAIN_PALETTES.length];
  return cachedCanvasTex(`nw_curtain_${paletteIdx % CURTAIN_PALETTES.length}_${seed}`, 512, 512, (g, w, h, rnd) => {
    const cols = 8;
    const floors = 6;
    const cw = w / cols;
    const fh = h / floors;
    g.fillStyle = hexRgba(pal.mullion);
    g.fillRect(0, 0, w, h);

    for (let f = 0; f < floors; f++) {
      const y0 = f * fh;
      // Spandrel antar lantai
      g.fillStyle = hexRgba(pal.spandrel);
      g.fillRect(0, y0 + fh * 0.78, w, fh * 0.22);
      for (let c = 0; c < cols; c++) {
        const x0 = c * cw;
        const gr = g.createLinearGradient(x0, y0, x0 + cw, y0 + fh * 0.78);
        const shift = 0.9 + rnd() * 0.2;
        gr.addColorStop(0, shadeHex(pal.glassA, shift));
        gr.addColorStop(0.65, shadeHex(pal.glassB, shift));
        gr.addColorStop(1, shadeHex(pal.glassB, shift * 0.85));
        g.fillStyle = gr;
        g.fillRect(x0 + 3, y0 + 2, cw - 6, fh * 0.74);

        // Kedalaman ruang interior / tirai vertikal tipis
        if (rnd() < 0.45) {
          g.fillStyle = 'rgba(235,244,252,0.16)';
          g.fillRect(x0 + 5, y0 + 4, cw - 10, fh * (0.18 + rnd() * 0.28));
        } else if (rnd() < 0.25) {
          g.fillStyle = 'rgba(18,24,32,0.22)';
          g.fillRect(x0 + 5, y0 + 4, cw - 10, fh * 0.68);
        }

        // Refleksi langit miring halus
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.beginPath();
        g.moveTo(x0 + 4, y0 + 2);
        g.lineTo(x0 + cw * 0.55, y0 + 2);
        g.lineTo(x0 + cw * 0.2, y0 + fh * 0.74);
        g.lineTo(x0 + 4, y0 + fh * 0.74);
        g.closePath();
        g.fill();
      }
      // Garis transom horizontal
      g.fillStyle = hexRgba(pal.mullion);
      g.fillRect(0, y0 + fh * 0.75, w, 3);
    }
  });
}

export function curtainWallBump(): THREE.Texture {
  return cachedCanvasTex(
    'nw_curtain_bump',
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#555555';
      g.fillRect(0, 0, w, h);
      const cols = 8;
      const floors = 6;
      const cw = w / cols;
      const fh = h / floors;
      g.fillStyle = '#dcdcdc';
      for (let c = 0; c <= cols; c++) g.fillRect(c * cw - 2, 0, 4, h);
      for (let f = 0; f < floors; f++) {
        g.fillRect(0, f * fh + fh * 0.76, w, fh * 0.24);
      }
    },
    { srgb: false }
  );
}

/** Fasad beton pracetak berusuk modern dengan deretan jendela cekung. */
export function precastRibConcreteTex(baseHex = 0xc9c5bc, seed = 200): THREE.Texture {
  return cachedCanvasTex(`nw_precast_${baseHex}_${seed}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = hexRgba(baseHex);
    g.fillRect(0, 0, w, h);
    addAggregateNoise(g, w, h, rnd, 3200, ['rgba(50,48,44,0.10)', 'rgba(255,255,255,0.12)'], 1.6);
    const cols = 6;
    const floors = 5;
    const cw = w / cols;
    const fh = h / floors;
    for (let f = 0; f < floors; f++) {
      const y0 = f * fh;
      // Garis lis lantai
      g.fillStyle = shadeHex(baseHex, 0.78);
      g.fillRect(0, y0 + fh - 5, w, 5);
      for (let c = 0; c < cols; c++) {
        const x0 = c * cw;
        // Pilar vertikal menonjol
        g.fillStyle = shadeHex(baseHex, 1.07);
        g.fillRect(x0 + 2, y0, 10, fh);
        // Cekungan jendela
        g.fillStyle = '#2c3d4f';
        g.fillRect(x0 + 16, y0 + 12, cw - 26, fh * 0.62);
        // Kaca + kusen tengah
        const gr = g.createLinearGradient(x0 + 16, y0 + 12, x0 + cw - 10, y0 + fh * 0.72);
        gr.addColorStop(0, '#6a8ea8');
        gr.addColorStop(1, '#2f495e');
        g.fillStyle = gr;
        g.fillRect(x0 + 19, y0 + 15, cw - 32, fh * 0.56);
        g.fillStyle = shadeHex(baseHex, 0.72);
        g.fillRect(x0 + cw * 0.5, y0 + 15, 2.5, fh * 0.56);
      }
    }
  });
}

export function facadeBumpTex(): THREE.Texture {
  return cachedCanvasTex(
    'nw_facade_bump',
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#c8c8c8';
      g.fillRect(0, 0, w, h);
      const cols = 6;
      const floors = 5;
      const cw = w / cols;
      const fh = h / floors;
      for (let f = 0; f < floors; f++) {
        for (let c = 0; c < cols; c++) {
          g.fillStyle = '#383838';
          g.fillRect(c * cw + 8, f * fh + 6, cw - 13, fh * 0.62);
        }
      }
    },
    { srgb: false }
  );
}

/** Fasad bata komersial berjendela berbingkai batu. */
export function urbanBrickFacadeTex(brickHex = 0x8f4c3a, seed = 300): THREE.Texture {
  return cachedCanvasTex(`nw_brick_${brickHex}_${seed}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#b9afa0';
    g.fillRect(0, 0, w, h);
    const rows = 32;
    const bCols = 10;
    const rh = h / rows;
    const bw = w / bCols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= bCols; c++) {
        g.fillStyle = shadeHex(brickHex, 0.85 + rnd() * 0.28);
        g.fillRect(c * bw + off + 1.5, r * rh + 1.5, bw - 3, rh - 3);
      }
    }
    // Jendela berjajar dengan ambang batu
    const winCols = 4;
    const winFloors = 4;
    const wc = w / winCols;
    const wf = h / winFloors;
    for (let f = 0; f < winFloors; f++) {
      for (let c = 0; c < winCols; c++) {
        const x = c * wc + wc * 0.22;
        const y = f * wf + wf * 0.16;
        const ww = wc * 0.56;
        const wh = wf * 0.62;
        g.fillStyle = '#d4cab8';
        g.fillRect(x - 4, y - 6, ww + 8, 8);
        g.fillRect(x - 4, y + wh, ww + 8, 7);
        g.fillStyle = '#293949';
        g.fillRect(x, y, ww, wh);
        g.fillStyle = '#5f7e96';
        g.fillRect(x + 4, y + 4, ww * 0.45, wh - 8);
        g.fillRect(x + ww * 0.52, y + 4, ww * 0.43, wh - 8);
      }
    }
  });
}

/** Batu kapur neoklasik ashlar untuk balai kota, museum, perpustakaan. */
export function neoclassicalStoneTex(baseHex = 0xdad2c2, seed = 400): THREE.Texture {
  return cachedCanvasTex(`nw_neoclassic_${baseHex}_${seed}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = hexRgba(baseHex);
    g.fillRect(0, 0, w, h);
    const rows = 12;
    const cols = 6;
    const rh = h / rows;
    const cw = w / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        g.fillStyle = shadeHex(baseHex, 0.94 + rnd() * 0.1);
        g.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
      }
    }
    addAggregateNoise(g, w, h, rnd, 2500, ['rgba(60,55,48,0.1)', 'rgba(255,255,255,0.12)'], 1.5);
    // Jendela tinggi arsitektur klasik
    for (let f = 0; f < 3; f++) {
      for (let c = 0; c < 4; c++) {
        const x = c * (w / 4) + 28;
        const y = f * (h / 3) + 26;
        const ww = w / 4 - 56;
        const wh = h / 3 - 52;
        g.fillStyle = shadeHex(baseHex, 0.78);
        g.fillRect(x - 5, y - 5, ww + 10, wh + 10);
        g.fillStyle = '#2d4154';
        g.fillRect(x, y, ww, wh);
        g.fillStyle = '#5e7e99';
        g.fillRect(x + 4, y + 4, ww - 8, wh - 8);
        g.fillStyle = '#e5ded0';
        g.fillRect(x + ww * 0.48, y + 3, 3, wh - 6);
        g.fillRect(x + 3, y + wh * 0.48, ww - 6, 3);
      }
    }
  });
}

/** Panel logam / terakota bergalur vertikal kontemporer untuk gedung unik. */
export function metallicPanelTex(baseHex = 0x9aa4ae, seed = 500): THREE.Texture {
  return cachedCanvasTex(`nw_metal_panel_${baseHex}_${seed}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = hexRgba(baseHex);
    g.fillRect(0, 0, w, h);
    const cols = 8;
    const rows = 8;
    const cw = w / cols;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tone = 0.9 + rnd() * 0.16;
        const gr = g.createLinearGradient(c * cw, r * rh, (c + 1) * cw, (r + 1) * rh);
        gr.addColorStop(0, shadeHex(baseHex, tone * 1.05));
        gr.addColorStop(1, shadeHex(baseHex, tone * 0.92));
        g.fillStyle = gr;
        g.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }
    // Jalur jendela pita horizontal per 2 baris
    for (let r = 0; r < rows; r += 2) {
      g.fillStyle = '#2a3d4f';
      g.fillRect(0, r * rh + 12, w, rh * 0.72);
      g.fillStyle = 'rgba(135,180,210,0.42)';
      g.fillRect(0, r * rh + 14, w, rh * 0.45);
      for (let c = 0; c < cols; c++) {
        g.fillStyle = shadeHex(baseHex, 0.75);
        g.fillRect(c * cw, r * rh + 12, 4, rh * 0.72);
      }
    }
  });
}

/** Membran kerikil atap gedung pencakar langit. */
export function roofGravelMembraneTex(seed = 600): THREE.Texture {
  return cachedCanvasTex(`nw_roof_grav_${seed}`, 256, 256, (g, w, h, rnd) => {
    g.fillStyle = '#6f7378';
    g.fillRect(0, 0, w, h);
    addAggregateNoise(g, w, h, rnd, 4500, ['rgba(30,32,36,0.22)', 'rgba(210,214,218,0.18)', 'rgba(95,98,102,0.25)'], 2.2);
    g.strokeStyle = 'rgba(40,42,46,0.4)';
    g.lineWidth = 2;
    for (let y = 64; y < h; y += 64) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
  });
}

/** Atap helipad 'H' berlingkar kuning-putih. */
export function helipadRoofTex(): THREE.Texture {
  return cachedCanvasTex('nw_helipad', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#595f66';
    g.fillRect(0, 0, w, h);
    addAggregateNoise(g, w, h, rnd, 3500, ['rgba(20,22,25,0.18)', 'rgba(230,234,238,0.12)'], 2);
    g.strokeStyle = '#facc15';
    g.lineWidth = 18;
    g.beginPath();
    g.arc(w / 2, h / 2, w * 0.36, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#f8fafc';
    g.fillRect(w * 0.34, h * 0.28, w * 0.08, h * 0.44);
    g.fillRect(w * 0.58, h * 0.28, w * 0.08, h * 0.44);
    g.fillRect(w * 0.34, h * 0.46, w * 0.32, h * 0.08);
  });
}

/** Kubah tembaga patina hijau-kebiruan berusuk untuk gedung pemerintahan / landmark. */
export function copperDomeTex(): THREE.Texture {
  return cachedCanvasTex('nw_copper_dome', 512, 256, (g, w, h, rnd) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#78aba0');
    gr.addColorStop(0.5, '#4c8076');
    gr.addColorStop(1, '#315952');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) {
      g.fillStyle = 'rgba(20,40,36,0.35)';
      g.fillRect(x, 0, 3, h);
      g.fillStyle = 'rgba(200,240,230,0.18)';
      g.fillRect(x + 3, 0, 2, h);
    }
    addAggregateNoise(g, w, h, rnd, 1200, ['rgba(255,255,255,0.08)', 'rgba(20,35,30,0.12)'], 2);
  });
}

/** Dinding batu travertine hangat untuk mansion mewah di bukit. */
export function travertineWallTex(seed = 710): THREE.Texture {
  return cachedCanvasTex(`nw_travertine_${seed}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#ddd3c0';
    g.fillRect(0, 0, w, h);
    const rows = 10;
    const cols = 4;
    const rh = h / rows;
    const cw = w / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.4);
      for (let c = -1; c <= cols; c++) {
        g.fillStyle = shadeHex(0xdfd5c3, 0.94 + rnd() * 0.1);
        g.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
      }
    }
    addAggregateNoise(g, w, h, rnd, 2200, ['rgba(120,105,85,0.12)', 'rgba(255,252,245,0.15)'], 1.8);
  });
}

/** Kisi bilah kayu cedar untuk plafon teras mansion & aksen villa modern. */
export function cedarWoodSlatTex(): THREE.Texture {
  return cachedCanvasTex('nw_cedar_slat', 256, 256, (g, w, h, rnd) => {
    g.fillStyle = '#8b5a36';
    g.fillRect(0, 0, w, h);
    const slats = 12;
    const sh = h / slats;
    for (let i = 0; i < slats; i++) {
      g.fillStyle = shadeHex(0x94603a, 0.88 + rnd() * 0.22);
      g.fillRect(0, i * sh + 1, w, sh - 2.5);
      g.fillStyle = 'rgba(30,15,5,0.45)';
      g.fillRect(0, (i + 1) * sh - 2, w, 2);
    }
  });
}

/** Air kolam renang infinity dengan pola kaustik cerah. */
export function infinityPoolWaterTex(): THREE.Texture {
  return cachedCanvasTex('nw_pool_water', 512, 512, (g, w, h, rnd) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#2aa8c8');
    gr.addColorStop(0.5, '#1e90b3');
    gr.addColorStop(1, '#167494');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(205,248,255,0.28)';
    g.lineWidth = 2;
    for (let i = 0; i < 48; i++) {
      g.beginPath();
      g.ellipse(rnd() * w, rnd() * h, 14 + rnd() * 28, 7 + rnd() * 16, rnd() * Math.PI, 0, Math.PI * 2);
      g.stroke();
    }
  });
}

/** Panel surya fotovoltaik untuk atap kanopi EV Supercharger. */
export function solarPanelGridTex(): THREE.Texture {
  return cachedCanvasTex('nw_solar_grid', 256, 256, (g, w, h) => {
    g.fillStyle = '#0f1f3d';
    g.fillRect(0, 0, w, h);
    const cols = 4;
    const rows = 6;
    const cw = w / cols;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const gr = g.createLinearGradient(c * cw, r * rh, (c + 1) * cw, (r + 1) * rh);
        gr.addColorStop(0, '#1b3b73');
        gr.addColorStop(1, '#12284f');
        g.fillStyle = gr;
        g.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }
    g.strokeStyle = '#94a3b8';
    g.lineWidth = 2;
    for (let c = 0; c <= cols; c++) {
      g.beginPath();
      g.moveTo(c * cw, 0);
      g.lineTo(c * cw, h);
      g.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      g.beginPath();
      g.moveTo(0, r * rh);
      g.lineTo(w, r * rh);
      g.stroke();
    }
  });
}

/** Lantai epoksi bengkel / hanggar VIP dengan garis pembatas bersih. */
export function workshopEpoxyFloorTex(accentHex = 0x3b82f6): THREE.Texture {
  return cachedCanvasTex(`nw_epoxy_${accentHex}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#c2c7ce';
    g.fillRect(0, 0, w, h);
    addAggregateNoise(g, w, h, rnd, 2000, ['rgba(255,255,255,0.12)', 'rgba(60,65,75,0.08)'], 1.5);
    g.strokeStyle = 'rgba(90,98,110,0.28)';
    g.lineWidth = 2;
    for (let p = 128; p < w; p += 128) {
      g.beginPath();
      g.moveTo(p, 0);
      g.lineTo(p, h);
      g.moveTo(0, p);
      g.lineTo(w, p);
      g.stroke();
    }
    g.fillStyle = hexRgba(accentHex, 0.75);
    g.fillRect(0, 0, w, 10);
    g.fillRect(0, h - 10, w, 10);
  });
}

/* ═══════════════════════ 3. Tekstur Detail Kendaraan & Pesawat ═══════════════════════ */

export function quiltedLeatherTex(baseHex = 0x26201c): THREE.Texture {
  return cachedCanvasTex(`nw_leather_${baseHex}`, 256, 256, (g, w, h, rnd) => {
    g.fillStyle = hexRgba(baseHex);
    g.fillRect(0, 0, w, h);
    addAggregateNoise(g, w, h, rnd, 1200, ['rgba(255,255,255,0.04)', 'rgba(0,0,0,0.12)'], 1.4);
    g.strokeStyle = shadeHex(baseHex, 1.45, 18, 0.45);
    g.lineWidth = 1.5;
    for (let offset = -w; offset <= w * 2; offset += 32) {
      g.beginPath();
      g.moveTo(offset, 0);
      g.lineTo(offset + h, h);
      g.stroke();
      g.beginPath();
      g.moveTo(offset, h);
      g.lineTo(offset + h, 0);
      g.stroke();
    }
  });
}

export function carbonFiberTex(): THREE.Texture {
  return cachedCanvasTex('nw_carbon', 128, 128, (g, w, h) => {
    g.fillStyle = '#1b1d21';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) {
      for (let x = 0; x < w; x += 8) {
        g.fillStyle = ((x / 8 + y / 8) % 2 === 0) ? '#292d34' : '#15171a';
        g.fillRect(x, y, 7, 7);
      }
    }
  });
}

export function carGrilleMeshTex(slats = true): THREE.Texture {
  return cachedCanvasTex(`nw_grille_${slats ? 'slat' : 'mesh'}`, 256, 128, (g, w, h) => {
    g.fillStyle = '#14171c';
    g.fillRect(0, 0, w, h);
    if (slats) {
      for (let y = 10; y < h; y += 16) {
        g.fillStyle = '#9aa3ad';
        g.fillRect(6, y, w - 12, 4);
        g.fillStyle = '#475569';
        g.fillRect(6, y + 4, w - 12, 2);
      }
    } else {
      g.strokeStyle = '#475569';
      g.lineWidth = 2;
      for (let x = -h; x < w + h; x += 14) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + h, h);
        g.moveTo(x + h, 0);
        g.lineTo(x, h);
        g.stroke();
      }
    }
  });
}

export function lampOpticTex(isTail: boolean): THREE.Texture {
  return cachedCanvasTex(`nw_lamp_${isTail ? 'tail' : 'head'}`, 256, 128, (g, w, h) => {
    g.fillStyle = isTail ? '#5c070b' : '#2a3441';
    g.fillRect(0, 0, w, h);
    if (isTail) {
      g.fillStyle = '#ef4444';
      g.fillRect(10, 18, w - 20, 26);
      g.fillRect(10, 82, w - 20, 20);
      g.fillStyle = '#f59e0b';
      g.fillRect(18, 52, w * 0.45, 18);
    } else {
      for (const cx of [w * 0.32, w * 0.68]) {
        const gr = g.createRadialGradient(cx, h * 0.5, 4, cx, h * 0.5, 34);
        gr.addColorStop(0, '#ffffff');
        gr.addColorStop(0.5, '#dbeafe');
        gr.addColorStop(1, '#334155');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(cx, h * 0.5, 34, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#f8fafc';
      g.fillRect(10, h - 18, w - 20, 8);
    }
  });
}

export function oledDashTex(mode: 'gt' | 'nucleon' | 'ev' | 'sedan'): THREE.Texture {
  return cachedCanvasTex(`nw_dash_${mode}`, 512, 128, (g, w, h) => {
    g.fillStyle = '#0f172a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#334155';
    g.lineWidth = 3;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = mode === 'nucleon' ? '#22d3ee' : mode === 'ev' ? '#34d399' : '#f8fafc';
    g.font = 'bold 28px Arial';
    g.textAlign = 'center';
    g.fillText(mode === 'nucleon' ? '480,000 KM RANGE' : mode === 'ev' ? '82% · 410 KM' : '124 KM/H · D6', w * 0.5, 58);
    g.fillStyle = '#94a3b8';
    g.font = 'bold 16px Arial';
    g.fillText(
      mode === 'nucleon' ? 'NUCLEON CORE ACTIVE · 0 FUEL' : mode === 'ev' ? 'BATTERY EV · REGEN ON' : 'FUEL 74% · TEMP 90°C',
      w * 0.5,
      94
    );
  });
}

/** Kulit badan pesawat komersial & jet pribadi dengan sambungan panel & baris jendela kabin. */
export function aircraftFuselageTex(schemeIdx: number): THREE.Texture {
  const stripes = ['#0f4c81', '#b91c1c', '#0f766e', '#1e293b', '#b45309'];
  const accent = stripes[Math.abs(schemeIdx) % stripes.length];
  return cachedCanvasTex(`nw_ac_skin_${schemeIdx}`, 512, 256, (g, w, h, rnd) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#f8fafc');
    gr.addColorStop(0.62, '#eef2f6');
    gr.addColorStop(1, '#cfd7e0');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // Garis panel aluminium pesawat
    g.strokeStyle = 'rgba(71,85,105,0.22)';
    g.lineWidth = 1;
    for (let x = 0; x < w; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    for (let y = 0; y < h; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    // Cheatline maskapai
    g.fillStyle = accent;
    g.fillRect(0, h * 0.52, w, 14);
    g.fillStyle = '#eab308';
    g.fillRect(0, h * 0.58, w, 4);
    // Deretan jendela kabin lonjong
    for (let x = 18; x < w - 12; x += 22) {
      g.fillStyle = '#1e293b';
      g.beginPath();
      g.roundRect(x, h * 0.38, 11, 16, 5);
      g.fill();
      g.fillStyle = 'rgba(148,197,232,0.55)';
      g.fillRect(x + 2, h * 0.395, 7, 7);
    }
    addAggregateNoise(g, w, h, rnd, 500, ['rgba(255,255,255,0.08)', 'rgba(30,41,59,0.05)'], 1.2);
  });
}

/* ═══════════════════════ 4. Generator 150 Desain Billboard Unik ═══════════════════════ */

interface AdBrandPalette {
  bg1: string;
  bg2: string;
  accent: string;
  text: string;
  cat: string;
  brand: string;
  headline: string;
  sub: string;
}

const AD_CATEGORIES: Array<{
  cat: string;
  brands: string[];
  headlines: string[];
  subs: string[];
  palettes: Array<[string, string, string, string]>;
}> = [
  {
    cat: 'AUTO',
    brands: ['AURELIA MOTORS', 'VALKYRIE GT', 'SOLARIS EV', 'KRONOS AUTOMOTIVE', 'ZENITH HYBRID'],
    headlines: ['TENAGA MURNI', 'NOL EMISI KOTA', 'KENDALI PRESISI', 'PERFORMA HARIAN', 'EVOLUSI JALAN RAYA'],
    subs: ['TEST DRIVE HARI INI', 'EFISIENSI 90% MOTOR LISTRIK', 'GARANSI 8 TAHUN BATERAI', 'DEALER PUSAT KOTA'],
    palettes: [['#0f172a', '#1e3a5f', '#38bdf8', '#f8fafc'], ['#1f2937', '#4b5563', '#f59e0b', '#ffffff']],
  },
  {
    cat: 'FUEL',
    brands: ['PETRA ENERGY', 'SOLARMAX RON98', 'HYDROGRID', 'VOLTCHARGE HUB', 'NEXUS POWER'],
    headlines: ['ISI 3 MENIT PENUH', 'FAST CHARGING 350KW', 'BAHAN BAKAR BERSIH', 'JARINGAN NASIONAL', 'ENERGI TANPA HENTI'],
    subs: ['TERSEDIA DI SPBU TOL', '80% DALAM 18 MENIT', 'STASIUN TERBUKA 24 JAM', 'HEMAT ENERGI PER KM'],
    palettes: [['#064e3b', '#047857', '#facc15', '#ffffff'], ['#7c2d12', '#b91c1c', '#fde047', '#ffffff']],
  },
  {
    cat: 'WATCH',
    brands: ['HOROLOGE GENEVE', 'TEMPORIS S.A.', 'VANGUARD CHRONO', 'MERIDIAN TIME', 'BELLAGIO WATCH'],
    headlines: ['PRESISI ABADI', 'KRONOGRAF TITANIUM', 'WARISAN WAKTU', 'EDISI TRILIUNER', 'KALIBER OTOMATIS'],
    subs: ['BUTIK LANTAI DASAR', 'KOLEKSI TERBATAS 2026', 'GARANSI SEUMUR HIDUP', 'SWISS MECHANICAL'],
    palettes: [['#18181b', '#27272a', '#d4af37', '#fafaf9'], ['#0c192c', '#162d4c', '#e2c07d', '#ffffff']],
  },
  {
    cat: 'AVIATION',
    brands: ['SKYLINE AIRWAYS', 'AEROJET PRIVATE', 'PACIFIC GLOBAL', 'ALTIUS EXECUTIVE', 'CRESTWOOD CHARTER'],
    headlines: ['TERBANG NON-STOP', 'KABIN PRIBADI VIP', 'RUTE INTERNASIONAL', 'AKSES HANGAR PRIVAT', 'KENYAMANAN PUNCAK'],
    subs: ['BANDARA INTERNASIONAL', 'BERANGKAT SETIAP JAM', 'CHARTER JET 24 JAM', 'LOUNGE EKSEKUTIF'],
    palettes: [['#0c4a6e', '#0284c7', '#fbbf24', '#ffffff'], ['#1e1b4b', '#312e81', '#38bdf8', '#f8fafc']],
  },
  {
    cat: 'TECH',
    brands: ['APEX QUANTUM', 'NEURA CLOUD', 'HELIX OPTICS', 'AETHER COMPUTING', 'LUMINA DISPLAY'],
    headlines: ['PROSESOR 2 NANOMETER', 'KECERDASAN REAL-TIME', 'LAYAR PRO 8K OLED', 'KEAMANAN DATA GLOBAL', 'ARSIKTETUR MASA DEPAN'],
    subs: ['HADIR DI PUSAT TEKNOLOGI', 'PERFORMA TANPA KOMPROMI', 'UNTUK KREATOR & INSINYUR', 'CLOUD INFRASTRUCTURE'],
    palettes: [['#111827', '#3730a3', '#22d3ee', '#ffffff'], ['#09090b', '#1e293b', '#a855f7', '#f8fafc']],
  },
  {
    cat: 'PROPERTY',
    brands: ['CRESTWOOD ESTATES', 'SKYPARK RESIDENCE', 'MERIDIAN TOWER', 'PACIFIC PENTHOUSE', 'HARBORFRONT'],
    headlines: ['VILA PUNCAK BUKIT', 'PENTHOUSE PUSAT KOTA', 'ARSIKTETUR KACA', 'HUNIAN BERKELAS', 'PANORAMA 360 DERAJAT'],
    subs: ['KAWASAN ELIT BARAT', 'SERTIFIKAT SIAP HUNI', 'KUNJUNGAN PRIVAT TERBUKA', 'AKSES TOL LANGSUNG'],
    palettes: [['#292524', '#44403c', '#eab308', '#fafaf9'], ['#14532d', '#166534', '#fde68a', '#ffffff']],
  },
  {
    cat: 'FINANCE',
    brands: ['ATLAS BANK', 'SOVEREIGN WEALTH', 'MONOLITH CAPITAL', 'VERITAS ASSET', 'CITADEL GLOBAL'],
    headlines: ['INVESTASI TERUKUR', 'PORTOFOLIO GLOBAL', 'KEPASTIAN MODAL', 'LAYANAN TRILIUNER', 'MITRA EKSPANSI'],
    subs: ['MENARA KEUANGAN BLOK A', 'MANAJEMEN ASET GLOBAL', 'TERDAFTAR & DIAWASI', 'KONSULTASI EKSEKUTIF'],
    palettes: [['#0f172a', '#1e293b', '#10b981', '#f8fafc'], ['#3b0764', '#581c87', '#f59e0b', '#ffffff']],
  },
  {
    cat: 'LIFESTYLE',
    brands: ['SOLSTICE COFFEE', 'MONARCH FASHION', 'VALE RESORT', 'NOIR ESPRESSO', 'ORION CINEMA'],
    headlines: ['AROMA PANGGANG MURNI', 'KOLEKSI MUSIM PANAS', 'LIBURAN PEGUNUNGAN', 'LAYAR IMAX LASER', 'GAYA TANPA BATAS'],
    subs: ['BOULEVARD UTAMA', 'BUKA SETIAP HARI', 'RESERVASI ONLINE', 'NIKMATI KUALITAS TERBAIK'],
    palettes: [['#451a03', '#78350f', '#fbbf24', '#fef3c7'], ['#831843', '#be185d', '#fbcfe8', '#ffffff']],
  },
];

function getAdSpec(index: number): AdBrandPalette {
  const catObj = AD_CATEGORIES[index % AD_CATEGORIES.length];
  const r = makeRng(index * 7919 + 17);
  const brand = catObj.brands[Math.floor(r() * catObj.brands.length)];
  const headline = catObj.headlines[Math.floor(r() * catObj.headlines.length)];
  const sub = catObj.subs[Math.floor(r() * catObj.subs.length)];
  const pal = catObj.palettes[Math.floor(r() * catObj.palettes.length)];
  return {
    bg1: pal[0],
    bg2: pal[1],
    accent: pal[2],
    text: pal[3],
    cat: catObj.cat,
    brand,
    headline,
    sub,
  };
}

function drawCategoryGraphic(g: CanvasRenderingContext2D, w: number, h: number, cat: string, accent: string, seed: number) {
  const r = makeRng(seed);
  const cx = w * 0.78;
  const cy = h * 0.5;
  g.save();
  g.strokeStyle = accent;
  g.fillStyle = accent;

  if (cat === 'WATCH') {
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, cy, 62, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48);
      g.lineTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58);
      g.stroke();
    }
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + 30, cy - 22);
    g.moveTo(cx, cy);
    g.lineTo(cx - 12, cy - 38);
    g.stroke();
  } else if (cat === 'AVIATION') {
    g.beginPath();
    g.moveTo(cx - 65, cy + 16);
    g.lineTo(cx + 62, cy - 24);
    g.lineTo(cx + 12, cy - 4);
    g.lineTo(cx + 4, cy - 42);
    g.lineTo(cx - 12, cy + 4);
    g.lineTo(cx - 48, cy + 28);
    g.closePath();
    g.fill();
  } else if (cat === 'AUTO' || cat === 'FUEL') {
    // Siluet mobil dinamis
    g.beginPath();
    g.moveTo(cx - 82, cy + 24);
    g.lineTo(cx - 72, cy + 2);
    g.lineTo(cx - 28, cy - 24);
    g.lineTo(cx + 32, cy - 22);
    g.lineTo(cx + 76, cy + 2);
    g.lineTo(cx + 80, cy + 24);
    g.closePath();
    g.fill();
    g.fillStyle = '#0f172a';
    g.beginPath();
    g.arc(cx - 48, cy + 26, 16, 0, Math.PI * 2);
    g.arc(cx + 48, cy + 26, 16, 0, Math.PI * 2);
    g.fill();
  } else if (cat === 'PROPERTY') {
    const heights = [95, 130, 78, 108];
    heights.forEach((bh, i) => {
      g.globalAlpha = 0.72 + (i % 2) * 0.25;
      g.fillRect(cx - 68 + i * 34, h - 30 - bh, 26, bh);
    });
    g.globalAlpha = 1;
  } else if (cat === 'FINANCE') {
    g.lineWidth = 5;
    g.beginPath();
    let px = cx - 72;
    let py = cy + 36;
    g.moveTo(px, py);
    for (let i = 1; i <= 5; i++) {
      px += 28;
      py -= 8 + r() * 22;
      g.lineTo(px, py);
    }
    g.stroke();
  } else {
    g.globalAlpha = 0.28;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.arc(cx - 10 + k * 14, cy + (k - 1) * 12, 34 + k * 14, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.lineWidth = 3;
    g.strokeRect(cx - 48, cy - 48, 96, 96);
  }
  g.restore();
}

/**
 * Menghasilkan 150 tekstur billboard berbeda (512×256).
 * Index 0 adalah billboard utama `NUCLEON X-1`; index 1..149 bervariasi per tema & tata letak.
 */
export function billboardAdTex(adIndex: number): THREE.Texture {
  const idx = ((adIndex % 150) + 150) % 150;
  if (idx === 0) {
    return cachedCanvasTex(
      'nw_billboard_ad_0_hd',
      1024,
      512,
      (g, w, h) => {
        // HERO BILLBOARD HD 1024x512: NUCLEON X-1
        const gr = g.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, '#061121');
        gr.addColorStop(0.5, '#0c243d');
        gr.addColorStop(1, '#10445b');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);

        // Pendar atmosferik radial di belakang siluet mobil
        const glow = g.createRadialGradient(w * 0.78, h * 0.56, 20, w * 0.78, h * 0.56, 290);
        glow.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
        glow.addColorStop(0.55, 'rgba(14, 165, 233, 0.12)');
        glow.addColorStop(1, 'rgba(6, 17, 33, 0)');
        g.fillStyle = glow;
        g.fillRect(0, 0, w, h);

        // Grid teknik halus latar kanan
        g.strokeStyle = 'rgba(148, 163, 184, 0.08)';
        g.lineWidth = 1.5;
        for (let x = 540; x < w; x += 32) {
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x, h);
          g.stroke();
        }
        for (let y = 0; y < h; y += 32) {
          g.beginPath();
          g.moveTo(540, y);
          g.lineTo(w, y);
          g.stroke();
        }

        // Lantai refleksi & siluet fastback Nucleon X-1 multi-lapis
        g.fillStyle = 'rgba(56, 189, 248, 0.14)';
        g.fillRect(580, 368, 410, 4);
        const carGr = g.createLinearGradient(610, 230, 975, 368);
        carGr.addColorStop(0, '#e2e8f0');
        carGr.addColorStop(0.45, '#7dd3fc');
        carGr.addColorStop(1, '#0284c7');
        g.fillStyle = carGr;
        g.beginPath();
        g.moveTo(606, 356);
        g.lineTo(626, 314);
        g.quadraticCurveTo(682, 260, 768, 250);
        g.lineTo(862, 252);
        g.quadraticCurveTo(932, 276, 974, 308);
        g.lineTo(988, 356);
        g.closePath();
        g.fill();

        // Kaca kabin gelap & garis DRL tajam pada siluet
        g.fillStyle = '#08182a';
        g.beginPath();
        g.moveTo(698, 298);
        g.quadraticCurveTo(758, 260, 848, 262);
        g.lineTo(898, 298);
        g.closePath();
        g.fill();
        g.fillStyle = '#f8fafc';
        g.fillRect(942, 312, 36, 7);
        g.fillStyle = '#ef4444';
        g.fillRect(614, 318, 28, 7);

        // Roda bervelg jari-jari terang
        for (const wx of [696, 906]) {
          g.fillStyle = '#070f1d';
          g.beginPath();
          g.arc(wx, 354, 34, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#cbd5e1';
          g.lineWidth = 4;
          g.beginPath();
          g.arc(wx, 354, 21, 0, Math.PI * 2);
          g.stroke();
          g.fillStyle = '#38bdf8';
          g.beginPath();
          g.arc(wx, 354, 6, 0, Math.PI * 2);
          g.fill();
        }

        // Garis pembatas bawah & bingkai aksen
        g.fillStyle = '#38bdf8';
        g.fillRect(46, 422, w - 92, 3);
        g.strokeStyle = 'rgba(226, 232, 240, 0.25)';
        g.lineWidth = 6;
        g.strokeRect(8, 8, w - 16, h - 16);

        // Tipografi HD ultra-tajam
        g.fillStyle = '#facc15';
        g.font = 'bold 34px Arial';
        g.fillText('MASA DEPAN SUDAH TIBA', 48, 78);

        g.fillStyle = '#ffffff';
        g.font = 'bold 52px "Arial Black", Arial';
        g.fillText('LUPAKAN SPBU.', 48, 152);
        g.font = 'bold 46px "Arial Black", Arial';
        g.fillText('LUPAKAN CHARGING STATION.', 48, 214);

        g.fillStyle = '#38bdf8';
        g.font = 'bold 50px "Arial Black", Arial';
        g.fillText('SAMBUT ERA NUKLIR!', 48, 286);

        g.fillStyle = '#f8fafc';
        g.font = 'bold 64px "Arial Black", Arial';
        g.fillText('NUCLEON X-1', 48, 382);

        g.fillStyle = '#e2e8f0';
        g.font = 'bold 26px Arial';
        g.fillText('THE NEXT GENERATION OF AUTOMOTIVE ENERGY', 48, 468);
        g.fillStyle = '#facc15';
        g.font = 'bold 30px "Arial Black", Arial';
        g.fillText('0800-NUCLEON', 725, 469);
      },
      { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, aniso: 8 }
    );
  }

  return cachedCanvasTex(
    `nw_billboard_ad_${idx}`,
    512,
    256,
    (g, w, h, rnd) => {
      const spec = getAdSpec(idx);
      const layout = idx % 4;
      const gr = g.createLinearGradient(layout % 2 ? w : 0, 0, layout % 2 ? 0 : w, h);
      gr.addColorStop(0, spec.bg1);
      gr.addColorStop(1, spec.bg2);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);

      // Motif geometris latar halus agar setiap papan unik
      g.fillStyle = 'rgba(255,255,255,0.06)';
      if (layout === 0) {
        g.fillRect(w * 0.56, 0, w * 0.44, h);
      } else if (layout === 1) {
        g.beginPath();
        g.moveTo(w * 0.52, 0);
        g.lineTo(w, 0);
        g.lineTo(w, h);
        g.lineTo(w * 0.4, h);
        g.closePath();
        g.fill();
      } else if (layout === 2) {
        for (let x = 0; x < w; x += 36) g.fillRect(x, 0, 12, h);
      } else {
        g.beginPath();
        g.arc(w * 0.78, h * 0.5, 118, 0, Math.PI * 2);
        g.fill();
      }

      drawCategoryGraphic(g, w, h, spec.cat, spec.accent, idx * 97 + 13);

      // Lencana kategori & seri nomor unik
      g.fillStyle = spec.accent;
      g.fillRect(24, 22, 130, 26);
      g.fillStyle = '#0f172a';
      g.font = 'bold 15px Arial';
      g.fillText(`${spec.cat} · #${String(idx).padStart(3, '0')}`, 32, 40);

      // Nama brand
      g.fillStyle = spec.text;
      g.font = 'bold 20px Arial';
      g.fillText(spec.brand, 24, 82);

      // Headline besar
      g.fillStyle = spec.accent;
      g.font = 'bold 31px "Arial Black", Arial';
      const words = spec.headline.split(' ');
      if (words.length >= 2) {
        const mid = Math.ceil(words.length / 2);
        g.fillText(words.slice(0, mid).join(' '), 24, 126);
        g.fillText(words.slice(mid).join(' '), 24, 162);
      } else {
        g.fillText(spec.headline, 24, 136);
      }

      // Garis pembatas & sub-tagline
      g.fillStyle = 'rgba(255,255,255,0.3)';
      g.fillRect(24, 184, 270, 2);
      g.fillStyle = spec.text;
      g.font = 'bold 15px Arial';
      g.fillText(spec.sub, 24, 214);

      // Bingkai tipis
      g.strokeStyle = 'rgba(255,255,255,0.25)';
      g.lineWidth = 4;
      g.strokeRect(4, 4, w - 8, h - 8);
      void rnd;
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, aniso: 4 }
  );
}

/** Papan penunjuk jalan tol (hijau/biru) di atas gantry jalan tol. */
export function gantrySignTex(line1: string, line2: string, exitTag = 'EXIT'): THREE.Texture {
  return cachedCanvasTex(
    `nw_gantry_${line1}_${line2}_${exitTag}`,
    512,
    192,
    (g, w, h) => {
      g.fillStyle = '#065f46';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#f8fafc';
      g.lineWidth = 6;
      g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#facc15';
      g.fillRect(22, 22, 110, 36);
      g.fillStyle = '#0f172a';
      g.font = 'bold 22px Arial';
      g.fillText(exitTag, 32, 47);
      g.fillStyle = '#ffffff';
      g.font = 'bold 34px Arial';
      g.fillText(line1, 22, 102);
      g.fillStyle = '#e2e8f0';
      g.font = 'bold 26px Arial';
      g.fillText(line2, 22, 148);
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

/* ═══════════════════════ 5. Tekstur Laut, Superyacht 70 m, Kronometer, Smartphone, & Tugu SPBU/EV ═══════════════════════ */

/** Permukaan air laut teluk 100% seamless tileable (tanpa garis sambungan ubin kotak!). */
export function oceanWaterTex(): THREE.Texture {
  return cachedCanvasTex('nw_ocean_water_seamless', 256, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    const d = img.data;
    const tau = Math.PI * 2;
    for (let y = 0; y < h; y++) {
      const v = (y / h) * tau;
      for (let x = 0; x < w; x++) {
        const u = (x / w) * tau;
        const w1 = Math.sin(u * 2 + v * 1) * 0.38;
        const w2 = Math.sin(u * 3 - v * 4 + 1.2) * 0.28;
        const w3 = Math.cos(u * 6 + v * 5 - 0.7) * 0.2;
        const w4 = Math.sin(u * 9 - v * 8 + 2.1) * 0.14;
        const hVal = 0.5 + 0.5 * (w1 + w2 + w3 + w4);
        const crest = Math.max(0, hVal - 0.72) * 2.2;
        const i = (y * w + x) * 4;
        d[i] = Math.min(255, Math.round(12 + hVal * 26 + crest * 115));
        d[i + 1] = Math.min(255, Math.round(92 + hVal * 52 + crest * 95));
        d[i + 2] = Math.min(255, Math.round(142 + hVal * 62 + crest * 70));
        d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
}

/** Peta tonjolan (bump map) gelombang laut 100% seamless periodik (bebas jahitan tepi ubin). */
export function oceanWaveBumpTex(): THREE.Texture {
  return cachedCanvasTex(
    'nw_ocean_bump_seamless',
    256,
    256,
    (g, w, h) => {
      const img = g.createImageData(w, h);
      const d = img.data;
      const tau = Math.PI * 2;
      for (let y = 0; y < h; y++) {
        const v = (y / h) * tau;
        for (let x = 0; x < w; x++) {
          const u = (x / w) * tau;
          const wave =
            Math.sin(u * 3 + v * 2) * 0.35 +
            Math.sin(u * 5 - v * 6 + 0.8) * 0.3 +
            Math.cos(u * 8 + v * 7 - 1.5) * 0.22 +
            Math.sin(u * 13 - v * 11 + 2.3) * 0.13;
          const c = Math.max(0, Math.min(255, Math.round(128 + wave * 110)));
          const i = (y * w + x) * 4;
          d[i] = c;
          d[i + 1] = c;
          d[i + 2] = c;
          d[i + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
    },
    { srgb: false }
  );
}

/** Lambung putih mutiara superyacht 70 m dengan garis air biru navy, aksen emas, dan jendela porthole kabin bawah. */
export function yachtHullTex(): THREE.Texture {
  return cachedCanvasTex(
    'nw_yacht_hull',
    1024,
    256,
    (g, w, h) => {
      g.fillStyle = '#f8fafc';
      g.fillRect(0, 0, w, h);
      // Garis air biru dongker & strip aksen emas di bagian bawah lambung
      g.fillStyle = '#0f2942';
      g.fillRect(0, h - 54, w, 54);
      g.fillStyle = '#d4a64a';
      g.fillRect(0, h - 62, w, 6);
      // Garis chine & panel sambungan lambung
      g.strokeStyle = 'rgba(148,163,184,0.35)';
      g.lineWidth = 2;
      for (let x = 64; x < w; x += 64) {
        g.beginPath();
        g.moveTo(x, 12);
        g.lineTo(x, h - 64);
        g.stroke();
      }
      // Deretan jendela porthole kabin tamu gelap mengkilap
      for (let i = 0; i < 8; i++) {
        const px = 190 + i * 76;
        g.fillStyle = '#1e293b';
        g.fillRect(px, 68, 48, 34);
        g.strokeStyle = '#94a3b8';
        g.lineWidth = 3;
        g.strokeRect(px, 68, 48, 34);
      }
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

/** Jam kronometer analog mewah di tengah dasbor Grand Tourer. */
export function chronometerDialTex(): THREE.Texture {
  return cachedCanvasTex(
    'nw_chrono_dial',
    256,
    256,
    (g, w, h) => {
      const cx = w * 0.5;
      const cy = h * 0.5;
      g.fillStyle = '#090d16';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#cbd5e1';
      g.lineWidth = 10;
      g.beginPath();
      g.arc(cx, cy, 114, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = '#f59e0b';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(cx, cy, 102, 0, Math.PI * 2);
      g.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r0 = i % 3 === 0 ? 78 : 86;
        g.strokeStyle = i % 3 === 0 ? '#f8fafc' : '#94a3b8';
        g.lineWidth = i % 3 === 0 ? 5 : 2.5;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        g.lineTo(cx + Math.cos(a) * 98, cy + Math.sin(a) * 98);
        g.stroke();
      }
      // Sub-dial kronograf bawah
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy + 44, 24, 0, Math.PI * 2);
      g.stroke();
      // Jarum jam & menit elegan
      g.strokeStyle = '#f8fafc';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + 48, cy - 36);
      g.stroke();
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx - 26, cy - 72);
      g.stroke();
      g.fillStyle = '#f59e0b';
      g.beginPath();
      g.arc(cx, cy, 8, 0, Math.PI * 2);
      g.fill();
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

/** Layar OLED smartphone titanium 3D saat menelepon showroom resmi Nucleon X-1. */
export function smartphoneScreenTex(): THREE.Texture {
  return cachedCanvasTex(
    'nw_phone_call',
    384,
    768,
    (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#071324');
      bg.addColorStop(0.55, '#0c2240');
      bg.addColorStop(1, '#050b16');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Status bar atas
      g.fillStyle = '#e2e8f0';
      g.font = 'bold 20px Arial';
      g.fillText('13:42', 26, 42);
      g.fillStyle = '#38bdf8';
      g.fillText('5G · VIP', w - 108, 42);

      // Lencana panggilan keluar
      g.fillStyle = 'rgba(16,185,129,0.22)';
      g.fillRect(72, 118, w - 144, 38);
      g.fillStyle = '#34d399';
      g.font = 'bold 22px Arial';
      g.textAlign = 'center';
      g.fillText('MEMANGGIL...', w * 0.5, 145);

      // Avatar inisial logo Nucleon
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(w * 0.5, 255, 62, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#0f2e4f';
      g.fill();
      g.fillStyle = '#f8fafc';
      g.font = 'bold 42px "Arial Black", Arial';
      g.fillText('NX-1', w * 0.5, 270);

      // Nama kontak & nomor showroom sesuai billboard
      g.fillStyle = '#ffffff';
      g.font = 'bold 31px Arial';
      g.fillText('NUCLEON', w * 0.5, 366);
      g.fillText('PRIVATE SHOWROOM', w * 0.5, 406);
      g.fillStyle = '#f59e0b';
      g.font = 'bold 28px Arial';
      g.fillText('0800-NUCLEON', w * 0.5, 456);
      g.fillStyle = '#94a3b8';
      g.font = 'bold 18px Arial';
      g.fillText('VIP CONCIERGE · JAKARTA METRO', w * 0.5, 492);

      // Tombol speaker, mute, & akhiri panggilan
      for (const [bxPos, lbl, col] of [
        [96, 'SPEAKER', '#1e293b'],
        [w * 0.5, 'JADWAL', '#0284c7'],
        [w - 96, 'KEYPAD', '#1e293b'],
      ] as const) {
        g.fillStyle = col;
        g.beginPath();
        g.arc(bxPos, 575, 30, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#cbd5e1';
        g.font = 'bold 13px Arial';
        g.fillText(lbl, bxPos, 622);
      }

      g.fillStyle = '#ef4444';
      g.beginPath();
      g.arc(w * 0.5, 686, 38, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.font = 'bold 18px Arial';
      g.fillText('TUTUP', w * 0.5, 692);
      g.textAlign = 'left';
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, aniso: 4 }
  );
}

/** Papan tugu harga BBM 3D di pinggir jalan masuk SPBU. */
export function spbuTotemTex(): THREE.Texture {
  return cachedCanvasTex(
    'nw_spbu_totem',
    256,
    512,
    (g, w, h) => {
      g.fillStyle = '#b91c1c';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      g.fillRect(14, 14, w - 28, 92);
      g.fillStyle = '#b91c1c';
      g.font = 'bold 42px "Arial Black", Arial';
      g.fillText('SPBU', 28, 72);
      g.fillStyle = '#0f172a';
      g.font = 'bold 18px Arial';
      g.fillText('METRO ENERGI 24 JAM', 28, 96);

      const rows: Array<[string, string, string]> = [
        ['RON 98', '14.500', '#38bdf8'],
        ['RON 92', '12.950', '#facc15'],
        ['DIESEL', '13.900', '#a3e635'],
        ['ANTREAN', 'RAMAI', '#f87171'],
      ];
      rows.forEach(([k, v, c], i) => {
        const y = 132 + i * 86;
        g.fillStyle = '#111827';
        g.fillRect(14, y, w - 28, 74);
        g.fillStyle = '#e2e8f0';
        g.font = 'bold 20px Arial';
        g.fillText(k, 26, y + 32);
        g.fillStyle = c;
        g.font = 'bold 28px Arial';
        g.fillText(v, 26, y + 64);
      });
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

/** Papan tugu 3D di pinggir jalan masuk EV Supercharger Hub. */
export function evTotemTex(): THREE.Texture {
  return cachedCanvasTex(
    'nw_ev_totem',
    256,
    512,
    (g, w, h) => {
      g.fillStyle = '#0f172a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#0284c7';
      g.fillRect(14, 14, w - 28, 108);
      g.fillStyle = '#ffffff';
      g.font = 'bold 34px "Arial Black", Arial';
      g.fillText('EV HUB', 26, 60);
      g.fillStyle = '#bae6fd';
      g.font = 'bold 20px Arial';
      g.fillText('FAST CHARGING 350 kW', 26, 98);

      const rows: Array<[string, string, string]> = [
        ['BAY 1', '38 MENIT', '#38bdf8'],
        ['BAY 2', '42 MENIT', '#38bdf8'],
        ['BAY 3', '35 MENIT', '#38bdf8'],
        ['STATUS', 'PENUH', '#f59e0b'],
      ];
      rows.forEach(([k, v, c], i) => {
        const y = 148 + i * 84;
        g.fillStyle = '#1e293b';
        g.fillRect(14, y, w - 28, 72);
        g.fillStyle = '#cbd5e1';
        g.font = 'bold 18px Arial';
        g.fillText(k, 26, y + 28);
        g.fillStyle = c;
        g.font = 'bold 26px Arial';
        g.fillText(v, 26, y + 60);
      });
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

/** Pelat nomor resmi kendaraan dengan garis aksen & kode wilayah. */
export function licensePlateTex(code = 'B 1 XN', accent = '#f8fafc'): THREE.Texture {
  return cachedCanvasTex(
    `nw_plate_${code}`,
    256,
    80,
    (g, w, h) => {
      g.fillStyle = '#111827';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#cbd5e1';
      g.lineWidth = 4;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#0284c7';
      g.fillRect(8, 8, 28, h - 16);
      g.fillStyle = accent;
      g.font = 'bold 38px "Arial Black", Arial';
      g.textAlign = 'center';
      g.fillText(code, w * 0.55, 52);
      g.fillStyle = '#94a3b8';
      g.font = 'bold 11px Arial';
      g.fillText('METRO · 08·29', w * 0.55, 70);
      g.textAlign = 'left';
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

/** Papan fascia kanopi SPBU menyala `METRO ENERGY · SPBU 24 JAM`. */
export function spbuFasciaTex(): THREE.Texture {
  return cachedCanvasTex(
    'nw_spbu_fascia',
    1024,
    128,
    (g, w, h) => {
      g.fillStyle = '#b91c1c';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      g.fillRect(0, h - 22, w, 14);
      g.fillStyle = '#facc15';
      g.fillRect(0, h - 8, w, 8);
      g.fillStyle = '#ffffff';
      g.font = 'bold 54px "Arial Black", Arial';
      g.fillText('METRO ENERGY', 42, 72);
      g.fillStyle = '#fef08a';
      g.font = 'bold 34px Arial';
      g.fillText('SPBU 24 JAM · RON 98 · RON 92 · DIESEL', 520, 68);
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

/** Layar digital harga & liter pada mesin dispenser pompa BBM SPBU. */
export function fuelPumpScreenTex(): THREE.Texture {
  return cachedCanvasTex(
    'nw_pump_lcd',
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#1e293b';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#b91c1c';
      g.fillRect(0, 0, w, 46);
      g.fillStyle = '#ffffff';
      g.font = 'bold 22px Arial';
      g.fillText('RON 98 · SUPER', 18, 31);
      // Layar LCD Rupiah & Liter
      g.fillStyle = '#091521';
      g.fillRect(16, 62, w - 32, 62);
      g.fillStyle = '#4ade80';
      g.font = 'bold 34px monospace';
      g.fillText('Rp 485.000', 26, 104);
      g.fillStyle = '#091521';
      g.fillRect(16, 134, w - 32, 52);
      g.fillStyle = '#38bdf8';
      g.font = 'bold 30px monospace';
      g.fillText('33.45 LITER', 26, 170);
      // Tombol pemilihan bahan bakar
      const cols = ['#ef4444', '#facc15', '#22c55e'];
      cols.forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect(18 + i * 76, 200, 64, 38);
      });
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

/** Layar status progres pengisian daya 350 kW pada stasiun EV Supercharger. */
export function evChargerScreenTex(): THREE.Texture {
  return cachedCanvasTex(
    'nw_ev_screen',
    256,
    384,
    (g, w, h) => {
      g.fillStyle = '#071324';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#0284c7';
      g.fillRect(0, 0, w, 58);
      g.fillStyle = '#ffffff';
      g.font = 'bold 24px "Arial Black", Arial';
      g.fillText('350 kW DC', 20, 38);
      // Cincin persentase baterai
      g.strokeStyle = '#1e293b';
      g.lineWidth = 14;
      g.beginPath();
      g.arc(w * 0.5, 165, 62, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = '#38bdf8';
      g.beginPath();
      g.arc(w * 0.5, 165, 62, -Math.PI * 0.5, Math.PI * 0.85);
      g.stroke();
      g.fillStyle = '#ffffff';
      g.font = 'bold 42px Arial';
      g.textAlign = 'center';
      g.fillText('68%', w * 0.5, 179);
      g.fillStyle = '#facc15';
      g.font = 'bold 22px Arial';
      g.fillText('34 MENIT TERSISA', w * 0.5, 272);
      g.fillStyle = '#94a3b8';
      g.font = 'bold 18px Arial';
      g.fillText('MENGISI · 142 kW', w * 0.5, 308);
      g.fillStyle = '#10b981';
      g.fillRect(36, 330, w - 72, 34);
      g.fillStyle = '#052e16';
      g.font = 'bold 18px Arial';
      g.fillText('CCS TERHUBUNG', w * 0.5, 353);
      g.textAlign = 'left';
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}
