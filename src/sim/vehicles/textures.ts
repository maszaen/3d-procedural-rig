/**
 * textures.ts — Tekstur prosedural (Canvas2D) untuk alat berat & fasilitas tambang.
 * Setiap tekstur punya pasangan bump map (luminans relief) → permukaan tidak datar tanpa file aset.
 * UV acuan: BoxGeometry (tiap sisi 0..1, v = 0 bawah) → kotoran/debu menumpuk di bagian bawah tiap panel.
 */
import * as THREE from 'three';
import { FILM_FONT } from '../../graphics/font';

type Draw = (g: CanvasRenderingContext2D, w: number, h: number, rnd: () => number) => void;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

const cache = new Map<string, THREE.Texture>();
function canvasTex(key: string, w: number, h: number, draw: Draw, opts: { srgb?: boolean; repeat?: [number, number] } = {}) {
  const k = `${key}|${opts.repeat?.join('x') ?? ''}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h, rng(hashStr(key)));
  const t = new THREE.CanvasTexture(c);
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
  t.anisotropy = 8;
  cache.set(k, t);
  return t;
}
function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function hex(c: number, a = 1) {
  const r = (c >> 16) & 255;
  const g = (c >> 8) & 255;
  const b = c & 255;
  return `rgba(${r},${g},${b},${a})`;
}
function speckle(g: CanvasRenderingContext2D, w: number, h: number, rnd: () => number, n: number, colors: string[], rMin: number, rMax: number) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(rnd() * colors.length)];
    const r = rMin + rnd() * (rMax - rMin);
    g.beginPath();
    g.ellipse(rnd() * w, rnd() * h, r, r * (0.5 + rnd() * 0.8), rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
}
/** Noise awan halus (beberapa oktaf kotak kabur). */
function cloudy(g: CanvasRenderingContext2D, w: number, h: number, rnd: () => number, color: string, alpha: number, cells = 8) {
  for (let o = 0; o < 3; o++) {
    const n = cells * (1 << o);
    const cw = w / n;
    const ch = h / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        g.globalAlpha = rnd() * alpha / (o + 1);
        g.fillStyle = color;
        g.fillRect(x * cw, y * ch, cw + 1, ch + 1);
      }
  }
  g.globalAlpha = 1;
  g.filter = 'none';
}
function blurPass(g: CanvasRenderingContext2D, w: number, h: number, px: number) {
  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const tg = tmp.getContext('2d')!;
  tg.filter = `blur(${px}px)`;
  tg.drawImage(g.canvas, 0, 0);
  g.clearRect(0, 0, w, h);
  g.drawImage(tmp, 0, 0);
}

/* ═══════════════════════ Cat logam (kuning alat berat, putih pickup, dsb.) ═══════════════════════ */
export function paintTex(color: number, dirt = 0.6, key = '') {
  return canvasTex(`paint${color}${dirt}${key}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = hex(color);
    g.fillRect(0, 0, w, h);
    // variasi warna cat (pudar matahari)
    const base = document.createElement('canvas');
    base.width = w;
    base.height = h;
    const bg = base.getContext('2d')!;
    cloudy(bg, w, h, rnd, '#ffffff', 0.08, 6);
    cloudy(bg, w, h, rnd, '#000000', 0.06, 5);
    blurPass(bg, w, h, 10);
    g.drawImage(base, 0, 0);
    // debu laterit menumpuk ke bawah panel
    const grd = g.createLinearGradient(0, h * 0.35, 0, h);
    grd.addColorStop(0, 'rgba(150,92,55,0)');
    grd.addColorStop(1, `rgba(150,92,55,${0.55 * dirt})`);
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, rnd, Math.round(900 * dirt), ['rgba(140,85,50,0.35)', 'rgba(110,70,45,0.3)', 'rgba(170,120,80,0.25)'], 0.6, 3.2);
    // percikan lumpur di bawah
    for (let i = 0; i < 160 * dirt; i++) {
      g.fillStyle = `rgba(${110 + rnd() * 40},${65 + rnd() * 25},${40 + rnd() * 15},${0.35 + rnd() * 0.4})`;
      const y = h - Math.pow(rnd(), 2.2) * h * 0.45;
      g.beginPath();
      g.ellipse(rnd() * w, y, 1 + rnd() * 5, 1 + rnd() * 3, rnd() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // goresan (cat terkelupas → logam gelap)
    g.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = rnd() < 0.5 ? 'rgba(60,55,50,0.55)' : 'rgba(200,200,200,0.25)';
      g.lineWidth = 0.6 + rnd() * 1.6;
      const x = rnd() * w;
      const y = rnd() * h;
      const a = rnd() * Math.PI;
      const L = 4 + rnd() * 30;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L);
      g.stroke();
    }
    // aliran karat tipis dari baut
    for (let i = 0; i < 10; i++) {
      const x = rnd() * w;
      const y = rnd() * h * 0.6;
      const gr = g.createLinearGradient(0, y, 0, y + 40 + rnd() * 60);
      gr.addColorStop(0, 'rgba(120,60,25,0.35)');
      gr.addColorStop(1, 'rgba(120,60,25,0)');
      g.fillStyle = gr;
      g.fillRect(x, y, 2 + rnd() * 3, 100);
    }
  });
}
export function paintBump() {
  return canvasTex('paintBump', 256, 256, (g, w, h, rnd) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, rnd, 900, ['#8a8a8a', '#767676'], 0.5, 1.6);
    blurPass(g, w, h, 0.6);
  }, { srgb: false });
}

/* ═══════════════════════ Pelat baja (diamond plate) & baja kusam ═══════════════════════ */
export function steelTex(dark = false) {
  return canvasTex(`steel${dark}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = dark ? '#3d4349' : '#6f767d';
    g.fillRect(0, 0, w, h);
    // serat sikat
    for (let i = 0; i < 600; i++) {
      g.strokeStyle = `rgba(255,255,255,${rnd() * 0.05})`;
      g.lineWidth = 1;
      const y = rnd() * h;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y + (rnd() - 0.5) * 6);
      g.stroke();
    }
    cloudy(g, w, h, rnd, '#3b2a1c', 0.12, 4);
    speckle(g, w, h, rnd, 500, ['rgba(120,75,45,0.3)', 'rgba(30,30,30,0.3)'], 0.6, 2.4);
    // noda oli
    for (let i = 0; i < 6; i++) {
      const gr = g.createRadialGradient(rnd() * w, rnd() * h, 2, rnd() * w, rnd() * h, 40 + rnd() * 50);
      gr.addColorStop(0, 'rgba(15,15,12,0.35)');
      gr.addColorStop(1, 'rgba(15,15,12,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
  });
}
export function diamondPlate() {
  return canvasTex('diamond', 256, 256, (g, w, h, rnd) => {
    g.fillStyle = '#7d848a';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        const cx = x * 32 + (y % 2) * 16 + 8;
        const cy = y * 32 + 8;
        g.save();
        g.translate(cx, cy);
        g.rotate(((x + y) % 2 ? 1 : -1) * 0.7);
        g.fillStyle = '#9aa2a8';
        g.fillRect(-11, -2.5, 22, 5);
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(-11, 2.5, 22, 1.5);
        g.restore();
      }
    speckle(g, w, h, rnd, 300, ['rgba(130,80,50,0.35)'], 0.6, 2);
  });
}
export function diamondBump() {
  return canvasTex('diamondBump', 256, 256, (g) => {
    g.fillStyle = '#404040';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        g.save();
        g.translate(x * 32 + (y % 2) * 16 + 8, y * 32 + 8);
        g.rotate(((x + y) % 2 ? 1 : -1) * 0.7);
        g.fillStyle = '#e0e0e0';
        g.fillRect(-11, -2.5, 22, 5);
        g.restore();
      }
  }, { srgb: false });
}

/* ═══════════════════════ Ban ═══════════════════════ */
/** Telapak ban OTR: u = keliling, v = lebar. Pola lug miring berselang (chevron) + tanah menempel. */
export function tireTread(lugs = 26) {
  return canvasTex(`tread${lugs}`, 1024, 256, (g, w, h, rnd) => {
    g.fillStyle = '#1b1b1b';
    g.fillRect(0, 0, w, h);
    const step = w / lugs;
    for (let i = 0; i < lugs; i++) {
      const x = i * step;
      for (const side of [0, 1]) {
        g.fillStyle = '#2b2b2b';
        g.beginPath();
        const y0 = side ? h * 0.52 : h * 0.02;
        const y1 = side ? h * 0.98 : h * 0.48;
        const sk = side ? step * 0.35 : -step * 0.35;
        const off = side ? step * 0.5 : 0;
        g.moveTo(x + off, y0);
        g.lineTo(x + off + step * 0.55, y0);
        g.lineTo(x + off + step * 0.55 + sk, y1);
        g.lineTo(x + off + sk, y1);
        g.closePath();
        g.fill();
      }
    }
    // tanah di alur
    speckle(g, w, h, rnd, 900, ['rgba(140,85,50,0.45)', 'rgba(120,72,45,0.4)'], 0.8, 3.5);
  });
}
export function tireTreadBump(lugs = 26) {
  return canvasTex(`treadBump${lugs}`, 512, 128, (g, w, h) => {
    g.fillStyle = '#202020';
    g.fillRect(0, 0, w, h);
    const step = w / lugs;
    for (let i = 0; i < lugs; i++) {
      const x = i * step;
      for (const side of [0, 1]) {
        g.fillStyle = '#e8e8e8';
        g.beginPath();
        const y0 = side ? h * 0.52 : h * 0.02;
        const y1 = side ? h * 0.98 : h * 0.48;
        const sk = side ? step * 0.35 : -step * 0.35;
        const off = side ? step * 0.5 : 0;
        g.moveTo(x + off, y0);
        g.lineTo(x + off + step * 0.55, y0);
        g.lineTo(x + off + step * 0.55 + sk, y1);
        g.lineTo(x + off + sk, y1);
        g.closePath();
        g.fill();
      }
    }
  }, { srgb: false });
}
/** Dinding samping ban (dipetakan ke CircleGeometry/RingGeometry: UV planar). */
export function tireSide() {
  return canvasTex('tireSide', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#1c1c1c';
    g.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    for (let r = 250; r > 120; r -= 6) {
      g.strokeStyle = r % 18 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.15)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.stroke();
    }
    // huruf timbul generik di dinding ban
    g.fillStyle = 'rgba(255,255,255,0.07)';
    g.font = `700 26px ${FILM_FONT}`;
    g.textAlign = 'center';
    for (let i = 0; i < 2; i++) {
      g.save();
      g.translate(cx, cy);
      g.rotate(i * Math.PI);
      g.fillText('OTR RADIAL  E-4  TUBELESS', 0, -196);
      g.restore();
    }
    // debu
    const gr = g.createRadialGradient(cx, cy, 120, cx, cy, 256);
    gr.addColorStop(0, 'rgba(150,95,60,0.05)');
    gr.addColorStop(1, 'rgba(150,95,60,0.35)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, rnd, 400, ['rgba(140,85,50,0.4)'], 0.8, 3);
  });
}
export function rimTex(color = 0xd9a520) {
  return canvasTex(`rim${color}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = hex(color);
    g.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.fillStyle = 'rgba(40,40,40,0.9)';
      g.beginPath();
      g.arc(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150, 11, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.beginPath();
      g.arc(cx + Math.cos(a) * 150 - 3, cy + Math.sin(a) * 150 - 3, 4, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 8;
    for (const r of [200, 110]) {
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.stroke();
    }
    const gr = g.createRadialGradient(cx, cy, 60, cx, cy, 256);
    gr.addColorStop(0, 'rgba(120,75,45,0)');
    gr.addColorStop(1, 'rgba(120,75,45,0.55)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, rnd, 300, ['rgba(120,70,40,0.4)'], 0.6, 2.5);
  });
}

/* ═══════════════════════ Rantai (track shoes) ═══════════════════════ */
/** u = sepanjang rantai (satu ulang = `shoes` sepatu), v = lebar rantai. */
export function trackTex(shoes = 8) {
  return canvasTex(`track${shoes}`, 1024, 256, (g, w, h, rnd) => {
    g.fillStyle = '#2a2a28';
    g.fillRect(0, 0, w, h);
    const step = w / shoes;
    for (let i = 0; i < shoes; i++) {
      const x = i * step;
      const gr = g.createLinearGradient(x, 0, x + step, 0);
      gr.addColorStop(0, '#3e3e3a');
      gr.addColorStop(0.5, '#55534d');
      gr.addColorStop(1, '#33322e');
      g.fillStyle = gr;
      g.fillRect(x + 3, 4, step - 6, h - 8);
      // grouser (sirip)
      g.fillStyle = '#6a675f';
      g.fillRect(x + step * 0.42, 4, step * 0.16, h - 8);
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(x + step * 0.58, 4, 3, h - 8);
      // baut
      for (const yy of [0.18, 0.82])
        for (const xx of [0.2, 0.8]) {
          g.fillStyle = '#1e1e1c';
          g.beginPath();
          g.arc(x + step * xx, h * yy, 6, 0, Math.PI * 2);
          g.fill();
        }
    }
    speckle(g, w, h, rnd, 1400, ['rgba(140,85,50,0.5)', 'rgba(110,70,45,0.45)', 'rgba(160,110,75,0.35)'], 1, 5);
  });
}
export function trackBump(shoes = 8) {
  return canvasTex(`trackBump${shoes}`, 512, 128, (g, w, h) => {
    g.fillStyle = '#303030';
    g.fillRect(0, 0, w, h);
    const step = w / shoes;
    for (let i = 0; i < shoes; i++) {
      g.fillStyle = '#909090';
      g.fillRect(i * step + 2, 2, step - 4, h - 4);
      g.fillStyle = '#f0f0f0';
      g.fillRect(i * step + step * 0.42, 2, step * 0.16, h - 4);
    }
  }, { srgb: false });
}

/* ═══════════════════════ Kaca, karet, lampu, pita ═══════════════════════ */
export function glassTex() {
  return canvasTex('glass', 256, 256, (g, w, h, rnd) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#5f7d8f');
    gr.addColorStop(0.45, '#22323d');
    gr.addColorStop(0.55, '#3f5866');
    gr.addColorStop(1, '#141c22');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // pantulan langit miring
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.beginPath();
    g.moveTo(w * 0.1, 0);
    g.lineTo(w * 0.35, 0);
    g.lineTo(w * 0.05, h);
    g.lineTo(-w * 0.2, h);
    g.closePath();
    g.fill();
    // debu di tepi bawah + jejak wiper
    const dg = g.createLinearGradient(0, h * 0.6, 0, h);
    dg.addColorStop(0, 'rgba(170,120,80,0)');
    dg.addColorStop(1, 'rgba(170,120,80,0.45)');
    g.fillStyle = dg;
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, rnd, 120, ['rgba(190,150,110,0.25)'], 0.5, 1.8);
  });
}
export function rubberTex() {
  return canvasTex('rubber', 256, 256, (g, w, h, rnd) => {
    g.fillStyle = '#1d1d1d';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, rnd, 500, ['rgba(255,255,255,0.03)', 'rgba(140,85,50,0.35)'], 0.6, 2.4);
  });
}
export function hazardStripe() {
  return canvasTex('hazard', 256, 64, (g, w, h) => {
    g.fillStyle = '#f2b705';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#151515';
    for (let x = -h; x < w + h; x += 48) {
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + 24, h);
      g.lineTo(x + 24 + h, 0);
      g.lineTo(x + h, 0);
      g.closePath();
      g.fill();
    }
  });
}
export function reflectTape() {
  return canvasTex('reflect', 256, 32, (g, w, h) => {
    for (let x = 0; x < w; x += 32) {
      g.fillStyle = (x / 32) % 2 ? '#f4f4f4' : '#d0242a';
      g.fillRect(x, 0, 32, h);
    }
  });
}
/** Nomor lambung unit (generik, tanpa merek). */
export function unitNumber(text: string, bg = 0xe7a919) {
  return canvasTex(`unit${text}${bg}`, 256, 128, (g, w, h) => {
    g.fillStyle = hex(bg);
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#111';
    g.font = `700 84px ${FILM_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4);
  });
}

/* ═══════════════════════ Fasilitas & tanah ═══════════════════════ */
export function concreteTex() {
  return canvasTex('concrete', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#a7a39b';
    g.fillRect(0, 0, w, h);
    cloudy(g, w, h, rnd, '#5d574e', 0.1, 6);
    blurPass(g, w, h, 6);
    speckle(g, w, h, rnd, 2500, ['rgba(70,65,60,0.25)', 'rgba(230,228,222,0.25)'], 0.4, 1.4);
    // garis bekisting & retak
    g.strokeStyle = 'rgba(60,55,50,0.35)';
    g.lineWidth = 2;
    for (let y = 128; y < h; y += 128) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      let x = rnd() * w;
      let y = rnd() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 8; k++) {
        x += (rnd() - 0.5) * 40;
        y += rnd() * 30;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    const gr = g.createLinearGradient(0, h * 0.6, 0, h);
    gr.addColorStop(0, 'rgba(150,92,55,0)');
    gr.addColorStop(1, 'rgba(150,92,55,0.5)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}
export function corrugatedTex(color = 0xb9c1c6) {
  return canvasTex(`corr${color}`, 256, 256, (g, w, h, rnd) => {
    for (let x = 0; x < w; x += 16) {
      const gr = g.createLinearGradient(x, 0, x + 16, 0);
      gr.addColorStop(0, hex(color));
      gr.addColorStop(0.5, '#ffffff');
      gr.addColorStop(1, hex(color));
      g.fillStyle = gr;
      g.fillRect(x, 0, 16, h);
    }
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = hex(color, 0.6);
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 14; i++) {
      const x = rnd() * w;
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(130,70,30,0.3)');
      gr.addColorStop(1, 'rgba(130,70,30,0)');
      g.fillStyle = gr;
      g.fillRect(x, rnd() * h * 0.5, 3 + rnd() * 5, h);
    }
  });
}
export function tankPanelTex() {
  return canvasTex('tankPanel', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#c3cacf';
    g.fillRect(0, 0, w, h);
    cloudy(g, w, h, rnd, '#6d7378', 0.1, 4);
    blurPass(g, w, h, 5);
    g.strokeStyle = 'rgba(60,65,70,0.5)';
    g.lineWidth = 3;
    for (let y = 0; y <= h; y += 128) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    for (let x = 0; x <= w; x += 170) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    // lelehan slurry dari bibir tangki
    for (let i = 0; i < 18; i++) {
      const x = rnd() * w;
      const L = 40 + rnd() * 200;
      const gr = g.createLinearGradient(0, 0, 0, L);
      gr.addColorStop(0, 'rgba(120,110,95,0.55)');
      gr.addColorStop(1, 'rgba(120,110,95,0)');
      g.fillStyle = gr;
      g.fillRect(x, 0, 3 + rnd() * 8, L);
    }
  });
}
/** Tanah tambang (detail, dikalikan warna verteks medan). Netral terang supaya warna verteks yang menentukan rona. */
export function groundDetailTex() {
  return canvasTex('groundDetail', 1024, 1024, (g, w, h, rnd) => {
    g.fillStyle = '#d8d8d8';
    g.fillRect(0, 0, w, h);
    cloudy(g, w, h, rnd, '#7a7a7a', 0.18, 8);
    blurPass(g, w, h, 8);
    // kerikil & kerakal
    for (let i = 0; i < 2600; i++) {
      const v = 150 + rnd() * 105;
      g.fillStyle = `rgba(${v},${v},${v},${0.35 + rnd() * 0.5})`;
      const r = 1 + Math.pow(rnd(), 3) * 9;
      const x = rnd() * w;
      const y = rnd() * h;
      g.beginPath();
      g.ellipse(x, y, r, r * (0.6 + rnd() * 0.4), rnd() * 3, 0, Math.PI * 2);
      g.fill();
      if (r > 4) {
        g.fillStyle = 'rgba(40,40,40,0.35)';
        g.beginPath();
        g.ellipse(x + r * 0.3, y + r * 0.35, r * 0.9, r * 0.5, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    speckle(g, w, h, rnd, 6000, ['rgba(90,90,90,0.25)', 'rgba(250,250,250,0.25)'], 0.4, 1.2);
    // retakan tanah kering
    g.strokeStyle = 'rgba(70,70,70,0.25)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 40; i++) {
      let x = rnd() * w;
      let y = rnd() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (rnd() - 0.5) * 50;
        y += (rnd() - 0.5) * 50;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}
export function groundBump() {
  return canvasTex('groundBump', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#7a7a7a';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) {
      const v = 130 + rnd() * 125;
      g.fillStyle = `rgb(${v},${v},${v})`;
      const r = 0.8 + Math.pow(rnd(), 3) * 6;
      g.beginPath();
      g.arc(rnd() * w, rnd() * h, r, 0, Math.PI * 2);
      g.fill();
    }
    blurPass(g, w, h, 0.8);
  }, { srgb: false });
}
export function rockTex() {
  return canvasTex('rockOre', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#8a705a';
    g.fillRect(0, 0, w, h);
    cloudy(g, w, h, rnd, '#4b3c31', 0.25, 5);
    cloudy(g, w, h, rnd, '#b99a7a', 0.18, 7);
    blurPass(g, w, h, 3);
    // urat kuarsa (bijih emas berasosiasi dengan urat kuarsa)
    g.strokeStyle = 'rgba(235,228,210,0.55)';
    for (let i = 0; i < 9; i++) {
      g.lineWidth = 1 + rnd() * 3;
      g.beginPath();
      let x = rnd() * w;
      let y = rnd() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 7; k++) {
        x += (rnd() - 0.3) * 60;
        y += (rnd() - 0.5) * 40;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    speckle(g, w, h, rnd, 1500, ['rgba(40,30,25,0.3)', 'rgba(220,200,170,0.25)', 'rgba(200,170,90,0.25)'], 0.5, 2);
  });
}
export function leafTex() {
  return canvasTex('leaf', 256, 256, (g, w, h, rnd) => {
    g.fillStyle = '#3c6b2a';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, rnd, 900, ['rgba(90,140,55,0.6)', 'rgba(25,55,20,0.6)', 'rgba(120,160,70,0.4)'], 1.5, 6);
  });
}
export function barkTex() {
  return canvasTex('bark', 128, 256, (g, w, h, rnd) => {
    g.fillStyle = '#5a4433';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = `rgba(30,20,15,${0.2 + rnd() * 0.4})`;
      g.lineWidth = 1 + rnd() * 2;
      const x = rnd() * w;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + (rnd() - 0.5) * 10, h);
      g.stroke();
    }
  });
}

/* ═══════════════════════ Pabrik material ═══════════════════════ */
export interface MatOpts {
  rough?: number;
  metal?: number;
  bump?: THREE.Texture;
  bumpScale?: number;
  repeat?: [number, number];
  side?: THREE.Side;
  color?: number;
}
export function texMat(map: THREE.Texture, o: MatOpts = {}) {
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
  return new THREE.MeshStandardMaterial({
    map: m,
    color: o.color ?? 0xffffff,
    roughness: o.rough ?? 0.7,
    metalness: o.metal ?? 0.15,
    bumpMap: b,
    bumpScale: o.bumpScale ?? 1,
    side: o.side ?? THREE.FrontSide,
  });
}
