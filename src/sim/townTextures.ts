/**
 * townTextures.ts — Generator Tekstur Prosedural Frontier 1899 (Deterministik, Ringan, & Selaras Cel-Shaded).
 *
 * Memberi tekstur nyata pada seluruh latar kota Wild West yang dipakai syuting film:
 *   • Papan Dinding Kayu Horizontal (Clapboard Siding) untuk Saloon, Hotel, & Ruko
 *   • Susunan Bata Merah & Semen Tua (Running-Bond Brick) untuk Kantor Sheriff & Bank
 *   • Papan Kayu Lapuk berpaku (Boardwalk, Dermaga, Teras, Lantai Dalam, Pintu)
 *   • Batu Pahat & Pelataran Cobblestone (Plaza Balai Kota, Pondasi, Perapian)
 *   • Sirap Kayu & Seng Bergelombang (Atap Bangunan & Kanopi)
 *   • Wallpaper Damask 1899, Plester Tua, & Karpet Tenun (Interior Saloon & Sheriff)
 *   • Jalan Tanah Berdebu dengan Jejak Roda Kereta Kuda + Air Danau Beriak
 */
import * as THREE from 'three';
import { mulberry32 } from './mathx';
import type { MatKey } from './kit';

function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function rgbCss(r: number, g: number, b: number, a = 1): string {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return a >= 0.999 ? `rgb(${cr},${cg},${cb})` : `rgba(${cr},${cg},${cb},${a.toFixed(3)})`;
}

function tint(hex: number, mul: number, add = 0, a = 1): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbCss(r * mul + add, g * mul + add, b * mul + add, a);
}

function finishRepeatTex(c: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** 1. Dinding Papan Horizontal (Clapboard Siding) khas Ruko & Saloon Wild West */
export function makeClapboardTexture(baseHex: number, seed: number): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(seed);

  const rows = 8;
  const rowH = S / rows;
  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    const tone = 0.94 + rnd() * 0.12;
    const grad = g.createLinearGradient(0, y0, 0, y0 + rowH);
    grad.addColorStop(0, tint(baseHex, tone * 1.06));
    grad.addColorStop(0.78, tint(baseHex, tone * 0.96));
    grad.addColorStop(1, tint(baseHex, tone * 0.8));
    g.fillStyle = grad;
    g.fillRect(0, y0, S, rowH);

    // Serat kayu halus memanjang
    for (let k = 0; k < 14; k++) {
      const gy = y0 + 2 + rnd() * (rowH - 5);
      g.strokeStyle = rnd() > 0.5 ? tint(baseHex, 0.82, 0, 0.28) : tint(baseHex, 1.12, 6, 0.22);
      g.lineWidth = 1 + rnd() * 1.2;
      g.beginPath();
      g.moveTo(0, gy);
      g.bezierCurveTo(S * 0.33, gy + (rnd() - 0.5) * 3, S * 0.66, gy + (rnd() - 0.5) * 3, S, gy);
      g.stroke();
    }

    // Sambungan vertikal antar-papan + titik paku
    const jointX = Math.round(((r * 97 + Math.floor(rnd() * 45)) % (S - 32)) + 16);
    g.strokeStyle = tint(baseHex, 0.62, 0, 0.55);
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(jointX, y0 + 1);
    g.lineTo(jointX, y0 + rowH - 1);
    g.stroke();
    g.fillStyle = tint(baseHex, 0.48, 0, 0.65);
    g.fillRect(jointX - 4, y0 + 5, 2, 2);
    g.fillRect(jointX + 3, y0 + rowH - 7, 2, 2);

    // Garis bayangan bawah tiap bilah papan lapped siding
    g.fillStyle = tint(baseHex, 0.55, 0, 0.72);
    g.fillRect(0, y0 + rowH - 2.2, S, 2.2);
  }
  return finishRepeatTex(c);
}

/** 2. Susunan Bata Merah & Mortar Tua (Kantor Sheriff, Bank, & Gedung Koran) */
export function makeBrickTexture(baseHex: number, seed: number): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(seed);

  // Warna dasar mortar semen kapur berdebu
  g.fillStyle = '#c8baa2';
  g.fillRect(0, 0, S, S);

  const rows = 10;
  const cols = 4;
  const rh = S / rows;
  const cw = S / cols;
  const mortar = 3;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const bx = col * cw + offset + mortar * 0.5;
      const by = r * rh + mortar * 0.5;
      const bw = cw - mortar;
      const bh = rh - mortar;
      const tone = 0.84 + rnd() * 0.3;
      const warmShift = (rnd() - 0.5) * 16;
      const [br, bg, bb] = hexToRgb(baseHex);
      g.fillStyle = rgbCss(br * tone + warmShift, bg * tone, bb * tone - warmShift * 0.3);
      g.fillRect(bx, by, bw, bh);

      // Highlight tepi atas & bayangan bawah bata
      g.fillStyle = 'rgba(255,245,230,0.14)';
      g.fillRect(bx, by, bw, 2);
      g.fillStyle = 'rgba(25,14,10,0.24)';
      g.fillRect(bx, by + bh - 2, bw, 2);

      // Bintik pori bata tua
      for (let s = 0; s < 6; s++) {
        g.fillStyle = rnd() > 0.5 ? 'rgba(30,15,10,0.2)' : 'rgba(240,220,195,0.15)';
        g.fillRect(bx + rnd() * (bw - 3), by + rnd() * (bh - 3), 2.5, 2);
      }
    }
  }
  return finishRepeatTex(c);
}

/** 3. Papan Kayu Boardwalk, Dermaga, Lantai Saloon & Pintu */
export function makeWoodPlankTexture(baseHex: number, seed: number, planks = 6, weathered = true): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(seed);

  const pw = S / planks;
  for (let p = 0; p < planks; p++) {
    const x0 = p * pw;
    const tone = 0.88 + rnd() * 0.22;
    g.fillStyle = tint(baseHex, tone);
    g.fillRect(x0, 0, pw, S);

    // Serat kayu vertikal + mata kayu (knot)
    for (let k = 0; k < 18; k++) {
      const gx = x0 + 2 + rnd() * (pw - 4);
      g.strokeStyle = rnd() > 0.45 ? tint(baseHex, 0.74, 0, 0.32) : tint(baseHex, 1.14, 5, 0.2);
      g.lineWidth = 1 + rnd() * 1.4;
      g.beginPath();
      g.moveTo(gx, 0);
      g.bezierCurveTo(gx + (rnd() - 0.5) * 4, S * 0.35, gx + (rnd() - 0.5) * 4, S * 0.7, gx, S);
      g.stroke();
    }

    if (rnd() > 0.45) {
      const kx = x0 + pw * (0.3 + rnd() * 0.4);
      const ky = S * (0.15 + rnd() * 0.7);
      g.strokeStyle = tint(baseHex, 0.58, 0, 0.48);
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(kx, ky, 3.5, 7, 0, 0, Math.PI * 2);
      g.stroke();
    }

    // Sekat celah antar-papan + paku besi di ujung papan
    const seamY = Math.round(((p * 83 + 40) % (S - 36)) + 18);
    if (weathered) {
      g.fillStyle = 'rgba(20,14,10,0.52)';
      g.fillRect(x0 + 1, seamY, pw - 2, 2);
      g.fillStyle = 'rgba(32,24,18,0.72)';
      g.fillRect(x0 + 6, seamY - 6, 2.5, 2.5);
      g.fillRect(x0 + pw - 9, seamY - 6, 2.5, 2.5);
      g.fillRect(x0 + 6, seamY + 5, 2.5, 2.5);
      g.fillRect(x0 + pw - 9, seamY + 5, 2.5, 2.5);
    }

    g.fillStyle = 'rgba(18,12,8,0.62)';
    g.fillRect(x0 + pw - 2, 0, 2, S);
    g.fillStyle = 'rgba(255,240,215,0.12)';
    g.fillRect(x0, 0, 1.5, S);
  }
  return finishRepeatTex(c);
}

/** 4. Batu Pahat & Cobblestone Pelataran Plaza */
export function makeStoneBlockTexture(baseHex: number, seed: number): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(seed);

  g.fillStyle = tint(baseHex, 0.68);
  g.fillRect(0, 0, S, S);

  const rows = 6;
  const rh = S / rows;
  for (let r = 0; r < rows; r++) {
    let x = -((r % 2) * 28);
    while (x < S) {
      const w = 48 + Math.floor(rnd() * 34);
      const tone = 0.88 + rnd() * 0.22;
      g.fillStyle = tint(baseHex, tone);
      g.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
      g.fillStyle = 'rgba(255,255,255,0.13)';
      g.fillRect(x + 2, r * rh + 2, w - 4, 2);
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.fillRect(x + 2, (r + 1) * rh - 4, w - 4, 2);
      x += w;
    }
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.1)';
    g.fillRect(rnd() * S, rnd() * S, 2, 2);
  }
  return finishRepeatTex(c);
}

/** 5. Atap Sirap Kayu (Shingles) & Seng Bergelombang (Corrugated Tin) */
export function makeShingleTexture(baseHex: number, seed: number): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(seed);

  const rows = 8;
  const cols = 8;
  const rh = S / rows;
  const cw = S / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      const y = r * rh;
      g.fillStyle = tint(baseHex, 0.86 + rnd() * 0.26);
      g.fillRect(x + 1, y, cw - 2, rh - 2);
      g.fillStyle = 'rgba(12,10,8,0.45)';
      g.fillRect(x, y + rh - 2.5, cw, 2.5);
    }
  }
  return finishRepeatTex(c);
}

export function makeCorrugatedTinTexture(baseHex: number, seed: number): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(seed);

  const ribs = 16;
  const rw = S / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * rw;
    const grad = g.createLinearGradient(x, 0, x + rw, 0);
    grad.addColorStop(0, tint(baseHex, 0.82));
    grad.addColorStop(0.45, tint(baseHex, 1.14));
    grad.addColorStop(1, tint(baseHex, 0.78));
    g.fillStyle = grad;
    g.fillRect(x, 0, rw, S);
  }
  // Noda karat tipis khas frontier & sambungan lembaran seng
  g.fillStyle = 'rgba(120,64,34,0.16)';
  for (let i = 0; i < 24; i++) {
    g.fillRect(rnd() * S, rnd() * S, 8 + rnd() * 22, 4 + rnd() * 10);
  }
  g.fillStyle = 'rgba(25,28,32,0.45)';
  g.fillRect(0, S * 0.5, S, 2.5);
  return finishRepeatTex(c);
}

/** 6. Wallpaper Interior 1899 (Saloon & Kantor Sheriff) & Karpet Tenun */
export function makeWallpaperTexture(baseHex: number, seed: number): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(seed);

  g.fillStyle = tint(baseHex, 1.0);
  g.fillRect(0, 0, S, S);

  // Garis vertikal klasik Victoria + ornamen belah ketupat halus
  const stripes = 8;
  const sw = S / stripes;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = tint(baseHex, i % 2 === 0 ? 0.91 : 1.06, 0, 0.65);
    g.fillRect(i * sw, 0, sw * 0.55, S);
    g.strokeStyle = tint(baseHex, 1.22, 12, 0.35);
    g.lineWidth = 1.5;
    for (let y = 16; y < S; y += 32) {
      const cx = i * sw + sw * 0.27;
      g.beginPath();
      g.moveTo(cx, y - 7);
      g.lineTo(cx + 6, y);
      g.lineTo(cx, y + 7);
      g.lineTo(cx - 6, y);
      g.closePath();
      g.stroke();
    }
  }
  // Wainscoting / bayangan patina halus
  for (let i = 0; i < 350; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,245,220,0.06)';
    g.fillRect(rnd() * S, rnd() * S, 3, 3);
  }
  return finishRepeatTex(c);
}

export function makeWovenFabricTexture(baseHex: number, seed: number): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(seed);
  g.fillStyle = tint(baseHex, 1.0);
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 4) {
    g.fillStyle = tint(baseHex, y % 8 === 0 ? 0.88 : 1.1, 0, 0.45);
    g.fillRect(0, y, S, 2);
  }
  for (let x = 0; x < S; x += 4) {
    g.fillStyle = tint(baseHex, x % 8 === 0 ? 1.08 : 0.9, 0, 0.35);
    g.fillRect(x, 0, 2, S);
  }
  for (let i = 0; i < 180; i++) {
    g.fillStyle = tint(baseHex, 0.8 + rnd() * 0.35, 0, 0.25);
    g.fillRect(rnd() * S, rnd() * S, 2, 2);
  }
  return finishRepeatTex(c);
}

/** Noise periodik berlapis dari belang tanah sampai butiran halus. */
export function makeEarthTexture(base: number, seed: number, stones = 900) {
  const size = 512, rnd = mulberry32(seed);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  const [red, green, blue] = hexToRgb(base);
  const shade = new Float32Array(size * size);
  for (let n = 4; n <= 256; n *= 2) {
    const grid = Float32Array.from({ length: n * n }, () => rnd() - 0.5);
    const value = (i: number, j: number) => grid[i % n + (j % n) * n];
    const ease = (u: number) => u * u * (3 - 2 * u);
    for (let j = 0; j < size; j++) {
      const y = j * n / size, b = Math.floor(y), v = ease(y - b);
      for (let i = 0; i < size; i++) {
        const x = i * n / size, a = Math.floor(x), u = ease(x - a);
        shade[i + j * size] += ((1 - v) * ((1 - u) * value(a, b) + u * value(a + 1, b))
          + v * ((1 - u) * value(a, b + 1) + u * value(a + 1, b + 1))) * ((n < 16 ? 0.12 : 0.28) / n ** 0.27);
      }
    }
  }
  for (let i = 0; i < shade.length; i++) {
    const f = 1 + shade[i] + (rnd() - 0.5) * 0.18;
    image.data[i * 4] = red * f;
    image.data[i * 4 + 1] = green * f;
    image.data[i * 4 + 2] = blue * f;
    image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  // Kelompok kerikil kecil dengan satu sisi terang dan bayangan kontak.
  for (let i = 0; i < stones; i++) {
    const x = 6 + rnd() * (size - 12), y = 6 + rnd() * (size - 12);
    const r = 0.55 + rnd() ** 3 * 3.2, a = rnd() * Math.PI;
    for (const h of [1, 0]) {
      ctx.fillStyle = tint(base, h ? 0.46 : 0.77 + rnd() * 0.62, 0, h ? 0.5 : 0.83);
      ctx.beginPath();
      ctx.ellipse(x, y + h * r * 0.46, r, r * 0.64, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return finishRepeatTex(canvas);
}

/** 7. Jalan Tanah Frontier Berdebu dengan Alur Roda Kereta & Kerikil */
export function makeFrontierRoadTexture(seed = 1899): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(seed);

  const earth = makeEarthTexture(0xb49a73, seed);
  g.drawImage(earth.image, 0, 0);
  earth.dispose();

  // Bercak variasi tanah liat & pasir kering
  for (let i = 0; i < 240; i++) {
    const r = 14 + rnd() * 44;
    const x = rnd() * S;
    const y = rnd() * S;
    const grad = g.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, rnd() > 0.5 ? 'rgba(146,120,86,0.28)' : 'rgba(205,184,146,0.25)');
    grad.addColorStop(1, 'rgba(180,154,115,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Alur halus roda kereta kuda & tapak sepatu/kuda
  for (const ry of [S * 0.28, S * 0.72]) {
    g.strokeStyle = 'rgba(112,88,60,0.34)';
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(0, ry);
    g.bezierCurveTo(S * 0.33, ry + 5, S * 0.66, ry - 5, S, ry);
    g.stroke();

    g.strokeStyle = 'rgba(218,198,162,0.24)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, ry - 7);
    g.lineTo(S, ry - 7);
    g.stroke();
  }

  // Kerikil & butiran tanah tajam
  const specks = ['#8f7553', '#cdb792', '#786043', '#bfa67e', '#655038'];
  for (let i = 0; i < 4800; i++) {
    g.fillStyle = specks[Math.floor(rnd() * specks.length)];
    g.globalAlpha = 0.25 + rnd() * 0.5;
    const w = 1 + rnd() * 3.8;
    g.fillRect(rnd() * S, rnd() * S, w, w * (0.65 + rnd() * 0.7));
  }
  g.globalAlpha = 1;
  return finishRepeatTex(c);
}

/** 8. Tekstur Riak Air Danau Malam/Siang */
export function makeLakeWaterTexture(seed = 404): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(seed);

  g.fillStyle = '#dceef5';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const w = 18 + rnd() * 42;
    g.strokeStyle = rnd() > 0.45 ? 'rgba(255,255,255,0.42)' : 'rgba(130,175,195,0.38)';
    g.lineWidth = 1.5 + rnd() * 1.5;
    g.beginPath();
    g.moveTo(x - w / 2, y);
    g.quadraticCurveTo(x, y + (rnd() - 0.5) * 6, x + w / 2, y);
    g.stroke();
  }
  return finishRepeatTex(c, 55, 28);
}

/**
 * Bangun peta tekstur lengkap untuk material `MatKey` Kota Wild West (`town`).
 * Menggunakan warna putih pada `MeshToonMaterial.color` bila tekstur sudah menyertakan warna dasar `TOWN_COLORS[k]`
 * sehingga detail serat kayu, bata, dan lesung semen tampil tajam tanpa menggelapkan palet asli!
 */
/** Kain tirai yang jatuh berlipat: terang gelapnya berganti ke samping. */
function makeCurtainTexture(color: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 32;
  const g = c.getContext('2d')!;
  g.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  g.fillRect(0, 0, 256, 32);
  for (let x = 0; x < 256; x++) {
    const fold = Math.sin((x / 256) * Math.PI * 2 * 23) + 0.5 * Math.sin((x / 256) * Math.PI * 2 * 9 + 1);
    g.fillStyle = fold > 0 ? `rgba(255,250,236,${0.13 * fold})` : `rgba(40,30,22,${-0.2 * fold})`;
    g.fillRect(x, 0, 1, 32);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function buildTownMaterialTextures(colors: Record<MatKey, number>): {
  textures: Partial<Record<MatKey, THREE.CanvasTexture>>;
  disposeAll: () => void;
} {
  const textures: Partial<Record<MatKey, THREE.CanvasTexture>> = {};
  const clapboardKeys: MatKey[] = [
    'wallCream',
    'wallWhite',
    'wallRed',
    'wallGreen',
    'wallBlue',
    'wallTan',
    'wallGray',
    'wallMustard',
  ];
  clapboardKeys.forEach((k, idx) => {
    textures[k] = makeClapboardTexture(colors[k], 101 + idx * 17);
  });

  textures.brick = makeBrickTexture(colors.brick, 307);
  textures.stone = makeStoneBlockTexture(colors.stone, 409);
  textures.plaza = makeStoneBlockTexture(colors.plaza, 419);
  textures.gravel = makeEarthTexture(colors.gravel, 431, 3300);
  textures.soil = makeEarthTexture(colors.soil, 991);
  textures.sand = makeEarthTexture(colors.sand, 422, 650);
  textures.redRock = makeEarthTexture(colors.redRock, 125, 340);
  textures.redRockDark = makeEarthTexture(colors.redRockDark, 126, 340);

  textures.deck = makeWoodPlankTexture(colors.deck, 503, 6, true);
  textures.deckDark = makeWoodPlankTexture(colors.deckDark, 521, 5, true);
  textures.floor = makeWoodPlankTexture(colors.floor, 541, 7, true);
  textures.floorDark = makeWoodPlankTexture(colors.floorDark, 557, 6, false);
  textures.door = makeWoodPlankTexture(colors.door, 569, 4, false);
  textures.post = makeWoodPlankTexture(colors.post, 577, 3, true);
  textures.trim = makeWoodPlankTexture(colors.trim, 587, 4, false);
  textures.trimDark = makeWoodPlankTexture(colors.trimDark, 599, 4, false);
  textures.trunk = makeWoodPlankTexture(colors.trunk, 607, 5, true);

  textures.roof = makeShingleTexture(colors.roof, 701);
  textures.roofDark = makeShingleTexture(colors.roofDark, 719);
  textures.roofTin = makeCorrugatedTinTexture(colors.roofTin, 733);

  textures.wallpaper = makeWallpaperTexture(colors.wallpaper, 809);
  textures.wallpaperBlue = makeWallpaperTexture(colors.wallpaperBlue, 821);
  textures.plaster = makeWallpaperTexture(colors.plaster, 829);
  textures.rug = makeWovenFabricTexture(colors.rug, 853);
  textures.curtain = makeCurtainTexture(colors.curtain);
  textures.cloth = makeWovenFabricTexture(colors.cloth, 863);
  textures.clothGreen = makeWovenFabricTexture(colors.clothGreen, 877);

  return {
    textures,
    disposeAll: () => {
      for (const tex of Object.values(textures)) tex?.dispose();
    },
  };
}

/** Tekstur bintik prosedural (lumpur, tanah) — deterministik, berulang. */
export function makeSpeckleTex(base: string, specks: string[], seed: number, density = 2600): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  let st = seed >>> 0;
  const rnd = () => ((st = (st * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < density; i++) {
    g.fillStyle = specks[Math.floor(rnd() * specks.length)];
    g.globalAlpha = 0.25 + rnd() * 0.45;
    const sz = 1 + rnd() * 3.5;
    g.fillRect(rnd() * 256, rnd() * 256, sz, sz * (0.6 + rnd()));
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
