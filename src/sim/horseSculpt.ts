/**
 * horseSculpt.ts — Mesin Pahat Geometri 3D & Tekstur Kulit Ukir (High-Craft Stylized Sculpting).
 *
 * Prinsip Craftsmanship Mutlak (Zero "Asal Jadi", Zero Primitive Bricks, Zero Gimbal-Flip Claws!):
 *   1. Parallel Transport Frames (Bishop Frames): semua ribbon rambut, kepang, dan tali kurva 3D
 *      menggunakan propagasi quaternion yang mulus (TIDAK PERNAH flip `refUp` 90° yang memelintir ujung!).
 *   2. Unified Sculpted Hair Silhouettes: surai (`buildSculptedManeDrapeGeometry`) & ekor
 *      (`buildSculptedTailPlumeGeometry`) dipahat sebagai massa mengalir utuh beresolusi tinggi dengan
 *      alur serat rambut halus + tepi berombak kaligrafis — BUKAN gerombolan sosis/tentakel terpisah!
 *   3. Real 3-Strand Interwoven Braid (`buildThreeStrandBraidGeometry`): kepang SEJATI dari 3 untaian
 *      heliks yang saling menyilang over-under di ruang 3D!
 *   4. Watertight Contoured 3D Western Tack: skirt pelana melengkung mengikuti barrel kuda,
 *      tanduk cekung LatheGeometry, fender kulit melengkung solid, Tapadero hood berbentuk almond,
 *      saddlebag empuk (superellipsoid) + flap melengkung, bedroll terjepit jam-pasir,
 *      tali bridle pipih menempel tengkorak, concho kubah, serta gesper berongga 3D asli!
 */
import * as THREE from 'three';
import type { HorseSaddleStyle } from './horseCustomization';

/* ═══════════════════════ 1. TEKSTUR KULIT UKIR WESTERN (TOOLED LEATHER 512×512) ═══════════════════════ */

const tooledTexCache = new Map<string, THREE.CanvasTexture>();

function makeLeatherPalette(style: HorseSaddleStyle): {
  base: string;
  groove: string;
  highlight: string;
  stitch: string;
  basketweave: boolean;
} {
  if (style === 'vaquero') {
    return { base: '#6a331f', groove: '#3d190e', highlight: '#8c4b30', stitch: '#e4d5be', basketweave: false };
  }
  if (style === 'cavalry') {
    return { base: '#7d4d29', groove: '#502e16', highlight: '#9f6a3f', stitch: '#d9be94', basketweave: false };
  }
  if (style === 'rancher') {
    return { base: '#8e5b31', groove: '#59361a', highlight: '#b27b4b', stitch: '#ebd5b0', basketweave: true };
  }
  if (style === 'outlaw') {
    // Charcoal-slate gelap terbaca jelas (BUKAN hitam pekat!)
    return { base: '#575c66', groove: '#41454d', highlight: '#737985', stitch: '#c95346', basketweave: true };
  }
  return { base: '#6d4128', groove: '#432515', highlight: '#8e5a3b', stitch: '#dfc49c', basketweave: false };
}

export function getTooledLeatherTexture(style: HorseSaddleStyle): THREE.CanvasTexture {
  const key = style === 'none' ? 'frontier' : style;
  const cached = tooledTexCache.get(key);
  if (cached) return cached;

  const p = makeLeatherPalette(style);
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, p.highlight);
  bg.addColorStop(0.5, p.base);
  bg.addColorStop(1, p.groove);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Fine organic leather grain
  for (let i = 0; i < 2400; i++) {
    const x = ((i * 733) % 512) + ((i * 19) % 7) - 3;
    const y = ((i * 419) % 512) + ((i * 31) % 7) - 3;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,210,0.045)' : 'rgba(20,10,5,0.065)';
    ctx.fillRect(x, y, 3, 2);
  }

  // Carved Western leather tooling
  if (p.basketweave) {
    const step = 36;
    for (let y = 32; y < size - 32; y += step) {
      for (let x = 32; x < size - 32; x += step) {
        const alt = ((Math.floor(x / step) + Math.floor(y / step)) & 1) === 0;
        ctx.save();
        ctx.translate(x + step * 0.5, y + step * 0.5);
        ctx.rotate(alt ? Math.PI * 0.25 : -Math.PI * 0.25);
        ctx.fillStyle = p.groove;
        ctx.fillRect(-13, -7, 26, 14);
        ctx.fillStyle = p.highlight;
        ctx.fillRect(-11, -5, 22, 10);
        ctx.strokeStyle = p.groove;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(-11, -5, 22, 10);
        ctx.restore();
      }
    }
  } else {
    ctx.strokeStyle = p.groove;
    ctx.lineWidth = 4.2;
    for (let gy = 96; gy <= size - 96; gy += 160) {
      for (let gx = 96; gx <= size - 96; gx += 160) {
        ctx.beginPath();
        ctx.arc(gx, gy, 36, 0.2, Math.PI * 1.75);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(gx + 18, gy - 16, 20, -0.4, Math.PI * 1.4);
        ctx.stroke();

        ctx.strokeStyle = p.highlight;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(gx - 2, gy - 2, 34, 0.3, Math.PI * 1.6);
        ctx.stroke();
        ctx.strokeStyle = p.groove;
        ctx.lineWidth = 4.2;
      }
    }
  }

  // Double border groove + saddle stitching
  ctx.strokeStyle = p.groove;
  ctx.lineWidth = 7;
  ctx.strokeRect(18, 18, size - 36, size - 36);
  ctx.strokeStyle = p.highlight;
  ctx.lineWidth = 2;
  ctx.strokeRect(25, 25, size - 50, size - 50);

  ctx.strokeStyle = p.stitch;
  ctx.lineWidth = 3.2;
  ctx.setLineDash([12, 9]);
  ctx.strokeRect(33, 33, size - 66, size - 66);
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  tooledTexCache.set(key, tex);
  return tex;
}

/* ═══════════════════════ 1B. TEKSTUR SERAT RAMBUT & FEATHERED HAIR CARDS (512×512 RDR2-GRADE!) ═══════════════════════ */

const hairStrandTexCache = new Map<'smooth' | 'braid', THREE.CanvasTexture>();
let hairCardTexPair: { map: THREE.CanvasTexture; alphaMap: THREE.CanvasTexture } | null = null;
let hairCardWhiskPair: { map: THREE.CanvasTexture; alphaMap: THREE.CanvasTexture } | null = null;

/**
 * Tekstur serat rambut kuda 512×512 skala abu-abu cerah (dikalikan vertexColor agar cocok ke SEMUA warna rambut!).
 * - `smooth`: 500+ helaian serat rambut halus sejajar + kilau sutra.
 * - `braid`: anyaman serat diagonal saling menyilang tajam ala kepang kuda RDR2.
 */
export function getHairStrandTexture(variant: 'smooth' | 'braid'): THREE.CanvasTexture {
  const cached = hairStrandTexCache.get(variant);
  if (cached) return cached;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (variant === 'braid') {
    ctx.fillStyle = '#c4c4c4';
    ctx.fillRect(0, 0, size, size);

    // Interlocking diagonal braided strand bundles with fine individual horsehair fibers!
    const bands = 8;
    const bandH = size / bands;
    for (let b = -2; b < bands + 2; b++) {
      const yBase = b * bandH;
      for (const dir of [-1, 1] as const) {
        ctx.save();
        ctx.beginPath();
        const xStart = dir > 0 ? 0 : size;
        const xMid = size * 0.5;
        const yOff = dir > 0 ? 0 : bandH * 0.5;
        ctx.moveTo(xStart, yBase + yOff);
        ctx.lineTo(xMid, yBase + yOff + bandH * 0.65);
        ctx.lineTo(xMid, yBase + yOff + bandH * 1.45);
        ctx.lineTo(xStart, yBase + yOff + bandH * 0.80);
        ctx.closePath();
        ctx.clip();

        // Base sculpted gradient across the braid bundle (bright ridge, dark tucked edge!)
        const g = ctx.createLinearGradient(0, yBase + yOff, 0, yBase + yOff + bandH * 1.2);
        g.addColorStop(0.0, '#787878');
        g.addColorStop(0.28, '#e6e6e6');
        g.addColorStop(0.55, '#ffffff');
        g.addColorStop(0.85, '#c8c8c8');
        g.addColorStop(1.0, '#6e6e6e');
        ctx.fillStyle = g;
        ctx.fillRect(0, yBase + yOff - 20, size, bandH * 2);

        // Fine brushed hair fibers running diagonally along the bundle
        for (let k = 0; k < 28; k++) {
          const t = k / 28;
          const lum = 150 + ((k * 53 + b * 31) % 105);
          ctx.strokeStyle = `rgba(${lum},${lum},${lum},0.65)`;
          ctx.lineWidth = 1.6 + (k % 3) * 0.7;
          ctx.beginPath();
          ctx.moveTo(xStart, yBase + yOff + t * bandH * 0.82);
          ctx.lineTo(xMid, yBase + yOff + bandH * 0.62 + t * bandH * 0.82);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Crisp center weave shadow seam
    const seam = ctx.createLinearGradient(size * 0.44, 0, size * 0.56, 0);
    seam.addColorStop(0, 'rgba(30,30,30,0)');
    seam.addColorStop(0.5, 'rgba(20,20,20,0.42)');
    seam.addColorStop(1, 'rgba(30,30,30,0)');
    ctx.fillStyle = seam;
    ctx.fillRect(size * 0.44, 0, size * 0.12, size);
  } else {
    // Silky longitudinal horsehair fiber base
    ctx.fillStyle = '#d6d6d6';
    ctx.fillRect(0, 0, size, size);

    // Subtle organic wave streaks across width
    for (let i = 0; i < 420; i++) {
      const x0 = ((i * 197.3) % size);
      const amp = 2.5 + (i % 5) * 1.4;
      const freq = 1 + (i % 2);
      const lum = i % 5 === 0 ? 115 : i % 3 === 0 ? 250 : 185 + ((i * 29) % 60);
      ctx.strokeStyle = `rgba(${lum},${lum},${lum},${i % 5 === 0 ? 0.42 : 0.55})`;
      ctx.lineWidth = 1.0 + (i % 3) * 0.85;
      ctx.beginPath();
      for (let y = 0; y <= size; y += 16) {
        const x = x0 + Math.sin((y / size) * Math.PI * 2 * freq + i) * amp;
        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Soft anisotropic hair sheen highlight band
    const sheen = ctx.createLinearGradient(0, size * 0.18, 0, size * 0.46);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, size * 0.18, size, size * 0.28);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  hairStrandTexCache.set(variant, tex);
  return tex;
}

/**
 * Membangun sepasang tekstur 512×512 (`colorMap` + `alphaMap`) untuk **Feathered 3D Hair Cards**!
 * - `y = 0` (UV `v = 1`): akar rambut padat lembut
 * - `y = 512` (UV `v = 0`): ratusan helaian rambut tipis berujung runcing halus (alpha-feathered tips seperti RDR2!)
 */
export function getHairCardTextures(style: 'lock' | 'whisk' = 'lock'): {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  if (style === 'lock' && hairCardTexPair) return hairCardTexPair;
  if (style === 'whisk' && hairCardWhiskPair) return hairCardWhiskPair;

  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d')!;

  const alpCanvas = document.createElement('canvas');
  alpCanvas.width = size;
  alpCanvas.height = size;
  const aCtx = alpCanvas.getContext('2d')!;

  // Base neutral bright hair tone on color canvas (keeps vertex-color tinting vivid, zero black fringes!)
  cCtx.fillStyle = '#dcdcdc';
  cCtx.fillRect(0, 0, size, size);

  // Transparent background on alpha canvas
  aCtx.fillStyle = '#000000';
  aCtx.fillRect(0, 0, size, size);

  const isWhisk = style === 'whisk';
  // Deterministic PRNG so hair cards are crisp & identical every frame
  let seed = isWhisk ? 918273 : 135791;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Clump centers that hair filaments naturally group toward as they feather at the bottom tips
  const clumps = isWhisk
    ? [
        { cx: 0.50, len: 0.98, spread: 0.16 },
        { cx: 0.34, len: 0.88, spread: 0.14 },
        { cx: 0.66, len: 0.88, spread: 0.14 },
        { cx: 0.22, len: 0.72, spread: 0.10 },
        { cx: 0.78, len: 0.72, spread: 0.10 },
      ]
    : [
        { cx: 0.50, len: 0.97, spread: 0.14 },
        { cx: 0.31, len: 0.86, spread: 0.13 },
        { cx: 0.69, len: 0.84, spread: 0.13 },
        { cx: 0.17, len: 0.68, spread: 0.09 },
        { cx: 0.83, len: 0.66, spread: 0.09 },
      ];

  // 1) Soft dense upper root body so roots fuse cleanly without pinholes
  const rootGrad = aCtx.createLinearGradient(0, 0, 0, size * (isWhisk ? 0.52 : 0.62));
  rootGrad.addColorStop(0.0, 'rgba(255,255,255,0.96)');
  rootGrad.addColorStop(0.55, 'rgba(255,255,255,0.88)');
  rootGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  aCtx.fillStyle = rootGrad;
  aCtx.beginPath();
  if (isWhisk) {
    aCtx.moveTo(size * 0.34, 0);
    aCtx.lineTo(size * 0.66, 0);
    aCtx.quadraticCurveTo(size * 0.84, size * 0.26, size * 0.76, size * 0.54);
    aCtx.lineTo(size * 0.24, size * 0.54);
    aCtx.quadraticCurveTo(size * 0.16, size * 0.26, size * 0.34, 0);
  } else {
    aCtx.moveTo(size * 0.14, 0);
    aCtx.lineTo(size * 0.86, 0);
    aCtx.quadraticCurveTo(size * 0.92, size * 0.34, size * 0.78, size * 0.64);
    aCtx.lineTo(size * 0.22, size * 0.64);
    aCtx.quadraticCurveTo(size * 0.08, size * 0.34, size * 0.14, 0);
  }
  aCtx.closePath();
  aCtx.fill();

  // 2) Draw 320 fine curved individual horsehair filaments with tapered feathered tips!
  const strandCount = isWhisk ? 280 : 340;
  for (let i = 0; i < strandCount; i++) {
    const cl = clumps[Math.floor(rand() * clumps.length)];
    const startX = isWhisk
      ? size * (0.34 + rand() * 0.32)
      : size * (0.10 + rand() * 0.80);
    const midX = size * THREE.MathUtils.clamp(cl.cx + (rand() - 0.5) * cl.spread * 2.1, 0.06, 0.94);
    const tipX = size * THREE.MathUtils.clamp(cl.cx + (rand() - 0.5) * cl.spread * 1.15, 0.04, 0.96);
    const endY = size * THREE.MathUtils.clamp(cl.len * (0.72 + rand() * 0.30), 0.35, 0.99);

    const wBase = (isWhisk ? 3.2 : 4.2) + rand() * 4.5;
    const lum = Math.round(135 + rand() * 120);
    const rootLum = Math.round(lum * 0.78);
    const tipLum = Math.min(255, Math.round(lum * 1.12));

    // Tapered stroke simulated in 3 smooth overlapping passes (thick root -> medium mid -> needle-fine tip!)
    const segs = [
      { t0: 0.0, t1: 0.45, w: wBase, alpha: 0.96 },
      { t0: 0.38, t1: 0.78, w: wBase * 0.66, alpha: 0.92 },
      { t0: 0.70, t1: 1.0, w: Math.max(1.2, wBase * 0.32), alpha: 0.85 },
    ];

    const evalQuad = (t: number): [number, number] => {
      const it = 1 - t;
      const x = it * it * startX + 2 * it * t * midX + t * t * tipX;
      const y = t * endY;
      return [x, y];
    };

    for (const sg of segs) {
      const [x0, y0] = evalQuad(sg.t0);
      const [xm, ym] = evalQuad((sg.t0 + sg.t1) * 0.5);
      const [x1, y1] = evalQuad(sg.t1);

      // Alpha strand
      aCtx.strokeStyle = `rgba(255,255,255,${sg.alpha})`;
      aCtx.lineWidth = sg.w;
      aCtx.lineCap = 'round';
      aCtx.beginPath();
      aCtx.moveTo(x0, y0);
      aCtx.quadraticCurveTo(xm, ym, x1, y1);
      aCtx.stroke();

      // Color strand with natural root->mid->tip shading
      const cg = cCtx.createLinearGradient(0, y0, 0, Math.max(y0 + 1, y1));
      const cA = sg.t0 < 0.2 ? rootLum : lum;
      const cB = sg.t1 > 0.7 ? tipLum : lum;
      cg.addColorStop(0, `rgb(${cA},${cA},${cA})`);
      cg.addColorStop(1, `rgb(${cB},${cB},${cB})`);
      cCtx.strokeStyle = cg;
      cCtx.lineWidth = sg.w + 1.4; // slightly wider color bleed kills any halo at alphaTest boundary!
      cCtx.lineCap = 'round';
      cCtx.beginPath();
      cCtx.moveTo(x0, y0);
      cCtx.quadraticCurveTo(xm, ym, x1, y1);
      cCtx.stroke();
    }
  }

  // 3) Subtle silky specular sheen across upper-mid hair card
  const sheen = cCtx.createLinearGradient(0, size * 0.14, 0, size * 0.42);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.20)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  cCtx.fillStyle = sheen;
  cCtx.fillRect(0, size * 0.14, size, size * 0.28);

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;

  const alphaMap = new THREE.CanvasTexture(alpCanvas);
  alphaMap.anisotropy = 4;
  alphaMap.needsUpdate = true;

  const pair = { map, alphaMap };
  if (style === 'lock') hairCardTexPair = pair;
  else hairCardWhiskPair = pair;
  return pair;
}

/**
 * Memahat **Curved 3D Feathered Hair Card** berpenampang melengkung cembung halus (`Parallel Transport` — ZERO twist!).
 * - UV `v = 1 - u` (akar `u = 0` di puncak tekstur -> ujung berbulu halus `u = 1` di bawah tekstur!)
 * - Lengkungan melintang `archCurve` membuat setiap kartu rambut tetap tampak bervolume 3D dari segala sudut!
 */
export function buildCurvedHairCardGeometry(opts: {
  points: THREE.Vector3[];
  widthBase: number;
  widthMid: number;
  widthTip: number;
  archCurve?: number;
  initNormal: THREE.Vector3;
  rollEndRad?: number;
  rootHex: number;
  midHex: number;
  tipHex: number;
  lengthSegs?: number;
  widthSegs?: number;
}): THREE.BufferGeometry {
  const {
    points,
    widthBase,
    widthMid,
    widthTip,
    archCurve = 0.012,
    initNormal,
    rollEndRad = 0,
    rootHex,
    midHex,
    tipHex,
    lengthSegs = 14,
    widthSegs = 4,
  } = opts;

  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.45);
  const frames = computeParallelFrames(curve, lengthSegs, initNormal);

  const cRoot = new THREE.Color(rootHex);
  const cMid = new THREE.Color(midHex);
  const cTip = new THREE.Color(tipHex);
  const cOut = new THREE.Color();

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const side = new THREE.Vector3();
  const norm = new THREE.Vector3();

  for (let r = 0; r <= lengthSegs; r++) {
    const u = r / lengthSegs;
    const f = frames[r];
    side.copy(f.binorm);
    norm.copy(f.norm);

    const roll = rollEndRad * u * u;
    if (Math.abs(roll) > 1e-4) {
      const cr = Math.cos(roll);
      const sr = Math.sin(roll);
      const sx = side.x, sy = side.y, sz = side.z;
      const nx = norm.x, ny = norm.y, nz = norm.z;
      side.set(sx * cr + nx * sr, sy * cr + ny * sr, sz * cr + nz * sr);
      norm.set(-sx * sr + nx * cr, -sy * sr + ny * cr, -sz * sr + nz * cr);
    }

    // Smooth quadratic Bezier width profile: root -> lush mid -> graceful tip
    const it = 1 - u;
    const halfW = (it * it * widthBase + 2 * it * u * widthMid + u * u * widthTip) * 0.5;
    const archH = archCurve * (1 - 0.55 * u);

    if (u < 0.38) cOut.copy(cRoot).lerp(cMid, u / 0.38);
    else cOut.copy(cMid).lerp(cTip, (u - 0.38) / 0.62);

    for (let j = 0; j <= widthSegs; j++) {
      const v = j / widthSegs; // 0 .. 1 across width
      const s = (v - 0.5) * 2; // -1 .. +1
      const lx = s * halfW;
      // Convex parabolic arch so the hair card catches light with real 3D curvature!
      const ly = (1 - s * s) * archH;

      positions.push(
        f.pos.x + side.x * lx + norm.x * ly,
        f.pos.y + side.y * lx + norm.y * ly,
        f.pos.z + side.z * lx + norm.z * ly
      );

      // Gentle highlight down the center ridge of the hair card
      const ridgeBoost = 0.92 + 0.12 * (1 - s * s);
      colors.push(
        Math.min(1, cOut.r * ridgeBoost),
        Math.min(1, cOut.g * ridgeBoost),
        Math.min(1, cOut.b * ridgeBoost)
      );
      // UV.y = 1 at root (canvas top y=0), UV.y = 0 at feathered tips (canvas bottom y=512)!
      uvs.push(v, 1 - u);
    }
  }

  const stride = widthSegs + 1;
  for (let r = 0; r < lengthSegs; r++) {
    for (let j = 0; j < widthSegs; j++) {
      const a = r * stride + j;
      const b = a + 1;
      const c = (r + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* ═══════════════════════ 2. PARALLEL TRANSPORT (BISHOP FRAMES) — ZERO GIMBAL TWIST! ═══════════════════════ */

interface CurveFrame {
  pos: THREE.Vector3;
  tan: THREE.Vector3;
  norm: THREE.Vector3; // primary "outward/up" axis
  binorm: THREE.Vector3; // primary "width/side" axis (tan × norm = binorm -> right-handed: norm × binorm = tan!)
}

function computeParallelFrames(
  curve: THREE.CatmullRomCurve3,
  segs: number,
  initNormalHint: THREE.Vector3
): CurveFrame[] {
  const frames: CurveFrame[] = [];
  const q = new THREE.Quaternion();

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const pos = curve.getPoint(u);
    const tan = curve.getTangent(u).normalize();
    let norm: THREE.Vector3;

    if (i === 0) {
      norm = initNormalHint.clone();
      const proj = norm.dot(tan);
      norm.addScaledVector(tan, -proj);
      if (norm.lengthSq() < 1e-6) {
        norm.set(Math.abs(tan.x) < 0.8 ? 1 : 0, Math.abs(tan.x) < 0.8 ? 0 : 1, 0);
        norm.addScaledVector(tan, -norm.dot(tan));
      }
      norm.normalize();
    } else {
      const prev = frames[i - 1];
      q.setFromUnitVectors(prev.tan, tan);
      norm = prev.norm.clone().applyQuaternion(q);
      // Re-orthogonalize to kill floating drift
      norm.addScaledVector(tan, -norm.dot(tan)).normalize();
    }

    // Right-handed basis: side = norm × tan (so tan × side = +norm -> consistent outward winding!)
    const binorm = new THREE.Vector3().crossVectors(norm, tan).normalize();
    frames.push({ pos, tan, norm, binorm });
  }
  return frames;
}

/* ═══════════════════════ 3. PAHAT RAMBUT STYLIZED BERKUALITAS STUDIO ═══════════════════════ */

/**
 * Memahat 1 helai pita rambut tipis melengkung kaligrafis (`Parallel Transport` — ZERO gimbal twist!).
 * Digunakan untuk poni (forelock), rumbai halus (accent wisps), & ujung kepang.
 */
export function buildSculptedHairLock(opts: {
  points: THREE.Vector3[];
  widthBase: number;
  widthPeak: number;
  thickBase: number;
  thickPeak: number;
  peakAt?: number;
  initNormal?: THREE.Vector3;
  rollEndRad?: number;
  fluteDepth?: number;
  fluteCount?: number;
  rootHex: number;
  midHex: number;
  tipHex: number;
  lengthSegs?: number;
  radialSegs?: number;
}): THREE.BufferGeometry {
  const {
    points,
    widthBase,
    widthPeak,
    thickBase,
    thickPeak,
    peakAt = 0.28,
    initNormal = new THREE.Vector3(0, 0, -1),
    rollEndRad = 0,
    fluteDepth = 0.10,
    fluteCount = 3,
    rootHex,
    midHex,
    tipHex,
    lengthSegs = 20,
    radialSegs = 16,
  } = opts;

  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.45);
  const frames = computeParallelFrames(curve, lengthSegs, initNormal);

  const cRoot = new THREE.Color(rootHex);
  const cMid = new THREE.Color(midHex);
  const cTip = new THREE.Color(tipHex);
  const cRidge = new THREE.Color();
  const cGroove = new THREE.Color();
  const cOut = new THREE.Color();

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const side = new THREE.Vector3();
  const up = new THREE.Vector3();

  for (let r = 0; r <= lengthSegs; r++) {
    const u = r / lengthSegs;
    const f = frames[r];
    side.copy(f.binorm);
    up.copy(f.norm);

    const roll = rollEndRad * u * u;
    if (Math.abs(roll) > 1e-4) {
      const cr = Math.cos(roll);
      const sr = Math.sin(roll);
      const sx = side.x, sy = side.y, sz = side.z;
      const ux = up.x, uy = up.y, uz = up.z;
      side.set(sx * cr + ux * sr, sy * cr + uy * sr, sz * cr + uz * sr);
      up.set(-sx * sr + ux * cr, -sy * sr + uy * cr, -sz * sr + uz * cr);
    }

    let wEnv: number;
    let tEnv: number;
    if (u < peakAt) {
      const k = u / Math.max(0.01, peakAt);
      const sk = k * k * (3 - 2 * k);
      wEnv = THREE.MathUtils.lerp(widthBase, widthPeak, sk);
      tEnv = THREE.MathUtils.lerp(thickBase, thickPeak, sk);
    } else {
      const k = (u - peakAt) / Math.max(0.01, 1 - peakAt);
      // Silky calligraphic taper to sharp soft tip (no blunt chop!)
      const env = Math.pow(Math.max(0, 1 - k), 0.88);
      wEnv = Math.max(0.0014, widthPeak * env);
      tEnv = Math.max(0.0012, thickPeak * env);
    }

    if (u < 0.32) cRidge.copy(cRoot).lerp(cMid, u / 0.32);
    else cRidge.copy(cMid).lerp(cTip, (u - 0.32) / 0.68);
    cGroove.copy(cRidge).multiplyScalar(0.86);

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const ang = v * Math.PI * 2;
      const ca = Math.cos(ang); // +1 = outer crest (+up), -1 = inner belly (-up)
      const sa = Math.sin(ang); // ±1 = left/right thin sleek ribbon edges

      const flute = Math.cos(ang * fluteCount);
      const fluteMod = 1 + fluteDepth * flute * Math.max(0, ca);
      const crescent = ca < 0 ? 0.45 : 1.0;

      const lx = sa * wEnv;
      const ly = ca * tEnv * crescent * fluteMod + (1 - sa * sa) * tEnv * 0.16;

      positions.push(
        f.pos.x + side.x * lx + up.x * ly,
        f.pos.y + side.y * lx + up.y * ly,
        f.pos.z + side.z * lx + up.z * ly
      );

      const shade = THREE.MathUtils.clamp(0.45 + 0.38 * ca + 0.18 * flute, 0, 1);
      cOut.copy(cGroove).lerp(cRidge, shade);
      colors.push(cOut.r, cOut.g, cOut.b);
      uvs.push(v, u);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < lengthSegs; r++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = r * stride + j;
      const b = a + 1;
      const c = (r + 1) * stride + j;
      const d = c + 1;
      // tan × side = +up -> (c-a) × (b-a) = outward!
      indices.push(a, c, b, b, c, d);
    }
  }

  // Root & tip caps
  const sIdx = positions.length / 3;
  positions.push(frames[0].pos.x, frames[0].pos.y, frames[0].pos.z);
  colors.push(cRoot.r, cRoot.g, cRoot.b);
  uvs.push(0.5, 0);
  for (let j = 0; j < radialSegs; j++) indices.push(sIdx, j, j + 1);

  const eIdx = positions.length / 3;
  const pEnd = frames[lengthSegs].pos;
  positions.push(pEnd.x, pEnd.y, pEnd.z);
  colors.push(cTip.r, cTip.g, cTip.b);
  uvs.push(0.5, 1);
  const lastRing = lengthSegs * stride;
  for (let j = 0; j < radialSegs; j++) indices.push(eIdx, lastRing + j + 1, lastRing + j);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Memahat SURAI UTUH MENGALIR BERKONTUR LEHER (`Unified Sculpted Mane Drape`, 44×20).
 * - Menempel mulus di puncak tengkuk (`poll -> withers`) dan jatuh mengikuti GRAVITASI
 *   ke samping leher (`side = +1` / `-1`), TIDAK PERNAH menabrak pelana!
 * - Satu siluet halus berujung berombak kaligrafis (5-7 puncak kunci rambut) + alur gelombang serat,
 *   sehingga garis outline tinta hanya membingkai siluet luar yang bersih (ZERO tumpukan gumpalan!).
 */
export function buildSculptedManeDrapeGeometry(opts: {
  neckLen: number;
  side: 1 | -1;
  drapeMin: number;
  drapeMax: number;
  thickness: number;
  flareOut?: number;
  scallopCount?: number;
  scallopAmp?: number;
  mainHex: number;
  highlightHex: number;
}): THREE.BufferGeometry {
  const {
    neckLen,
    side,
    drapeMin,
    drapeMax,
    thickness,
    flareOut = 0.015,
    scallopCount = 6,
    scallopAmp = 0.22,
    mainHex,
    highlightHex,
  } = opts;

  const cRoot = new THREE.Color(mainHex).multiplyScalar(0.84);
  const cMid = new THREE.Color(mainHex);
  const cHi = new THREE.Color(highlightHex);
  const cOut = new THREE.Color();

  const segU = 44; // poll (u=0) -> withers (u=1)
  const segV = 18; // crest root (v=0) -> curved drape along neck flank -> sharp feathered tip (v=1)
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Exact dorsal surface equation matching `buildNeckAndMane()` + upper nape up to occiput (`neckLen * 1.24`)!
  const yTop = neckLen * 1.24;
  const yBot = 0.055;
  const evalNeck = (uRaw: number) => {
    const uClamped = THREE.MathUtils.clamp(uRaw, 0, 1.18);
    const y = THREE.MathUtils.lerp(yTop, yBot, uClamped);
    // Curve slightly forward near the top nape (`u < 0.22`) so mane hugs right behind the skull & ears!
    const pollCurve = Math.pow(Math.max(0, 1 - uClamped / 0.24), 1.6);
    const zCenter = THREE.MathUtils.lerp(0.022, -0.004, Math.min(1, uClamped)) + pollCurve * 0.020;
    // Include neck ink outline (+0.012) & muscular lower flare so mane NEVER sinks into neck skin!
    const rx = THREE.MathUtils.lerp(0.088, 0.162, Math.pow(Math.min(1.15, uClamped), 0.78));
    const ryCrest = THREE.MathUtils.lerp(0.112, 0.198, Math.pow(Math.min(1.15, uClamped), 0.78));
    return { y, zCenter, rx, ryCrest };
  };

  // Sculpted scalloped lower edge profile (stays full right up to the poll behind the ears!)
  const evalEdgeLen = (u: number) => {
    const arch = Math.sin(Math.pow(u, 0.82) * Math.PI);
    const base = THREE.MathUtils.lerp(drapeMin, drapeMax, Math.pow(Math.max(0, arch), 0.48));
    const wave = Math.sin(u * Math.PI * scallopCount);
    const scallop = Math.pow(Math.abs(wave), 0.72) * scallopAmp - scallopAmp * 0.34;
    const pollFull = THREE.MathUtils.lerp(0.68, 1.0, THREE.MathUtils.smoothstep(u, 0, 0.10));
    const witherFade = 1 - THREE.MathUtils.smoothstep(u, 0.80, 1.0) * 0.58;
    return base * (1 + scallop) * pollFull * witherFade;
  };

  // Evaluate outer (`layer=+1`) and inner (`layer=-1`) shell of the draped mane sheet
  const evalShellPt = (u: number, v: number, layer: 1 | -1): { p: [number, number, number]; ridge: number } => {
    const nkRoot = evalNeck(u);
    const drape = evalEdgeLen(u);

    // Angle wrapping cleanly from slightly past crest (-0.14 rad) over neck shoulder down to side flank
    const maxWrap = THREE.MathUtils.clamp(0.86 + drape * 2.1, 0.94, 1.44);
    const theta = THREE.MathUtils.lerp(-0.14, maxWrap, Math.pow(v, 0.84));

    // Gravity direction in `neckGroup` (pitched ~32° forward): world -Y = (0, -0.848, +0.530)!
    const gravY = -0.84 * drape * Math.pow(v, 1.28);
    const gravZ = 0.40 * drape * Math.pow(v, 1.38);

    // CRITICAL: sample neck cross-section AT THE DRAPED HEIGHT `yActual`, where the neck is wider!
    const yActual = nkRoot.y + gravY;
    const uActual = (yTop - yActual) / Math.max(0.05, yTop - yBot);
    const nk = evalNeck(uActual);

    // Sculpted silky flowing hair-wave ridges running diagonally down the drape
    const strandPhase = u * Math.PI * scallopCount * 2 - v * 1.5;
    const strandRidge = Math.sin(strandPhase) * 0.65 + Math.cos(strandPhase * 2.0 + 0.6) * 0.35;

    // Plush 3D crest volume tapering smoothly to a crisp scalloped feathered lower hairline
    const tipFade = Math.pow(Math.max(0, 1 - v), 0.70);
    const rootFade = THREE.MathUtils.smoothstep(v, 0, 0.07);
    const halfT = thickness * (0.18 + 0.82 * tipFade) * (0.50 + 0.50 * rootFade);

    // Generous clearance outside the neck's surface + outline, plus lush crest arch & gentle tip flare!
    const crestPlush = Math.exp(-Math.pow((v - 0.22) / 0.28, 2)) * 0.016;
    const lift = 0.016 + crestPlush + Math.pow(v, 1.55) * flareOut + (layer > 0 ? strandRidge * 0.0055 * Math.sin(v * Math.PI) : 0);
    const outOff = lift + layer * halfT;

    const rX = nk.rx + outOff;
    const rZ = nk.ryCrest + outOff * 0.94;

    const x = side * Math.sin(theta) * rX + side * (Math.pow(v, 2.0) * flareOut * 0.55);
    const zBase = nk.zCenter - Math.cos(theta) * rZ;
    const z = zBase + gravZ;
    const y = yActual + Math.cos(theta) * (0.015 + outOff * 0.34) * (1 - v * 0.60);

    return { p: [x, y, z], ridge: strandRidge };
  };

  for (const layer of [1, -1] as const) {
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      for (let iv = 0; iv <= segV; iv++) {
        const v = iv / segV;
        const { p, ridge } = evalShellPt(u, v, layer);
        positions.push(p[0], p[1], p[2]);
        uvs.push(u, v);

        // Cel-shaded silky sheen band across the upper curve + warm highlight along strand ridges!
        const shoulderSheen = Math.exp(-Math.pow((v - 0.32) / 0.22, 2)) * 0.38;
        const tipGlow = Math.pow(v, 1.5) * 0.34;
        const tCol = THREE.MathUtils.clamp(
          (layer < 0 ? 0.12 : 0.26) + shoulderSheen + tipGlow + ridge * 0.16 * (layer > 0 ? 1 : 0),
          0,
          1
        );
        if (tCol < 0.45) cOut.copy(cRoot).lerp(cMid, tCol / 0.45);
        else cOut.copy(cMid).lerp(cHi, (tCol - 0.45) / 0.55);
        colors.push(cOut.r, cOut.g, cOut.b);
      }
    }
  }

  const ring = segV + 1;
  const plane = (segU + 1) * ring;
  // Winding check for `side = +1`:
  // iu increases: y decreases (-Y) -> T_u = (0, -1, 0)
  // iv increases: theta increases -> x increases (+X), z increases (+Z) -> T_v = (+, -, +)
  // Wait: at top-side (theta ~ pi/4): T_v = (+0.7, 0, +0.7), T_u = (0, -1, 0).
  // T_u × T_v = (0, -1, 0) × (+0.7, 0, +0.7) = (-0.7, 0, +0.7) — inward!
  // T_v × T_u = (+0.7, 0, +0.7) × (0, -1, 0) = (+0.7, 0, -0.7) — OUTWARD (+X, -Z)!
  // So for `side = +1`, triangle (a, b, c) where b = a+1 (iv+1 -> T_v) and c = a+ring (iu+1 -> T_u)
  // has normal (b-a) × (c-a) = T_v × T_u = OUTWARD!
  const flipOuter = side < 0;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * ring + iv;
      const b = a + 1;
      const c = (iu + 1) * ring + iv;
      const d = c + 1;
      if (flipOuter) {
        indices.push(a, c, b, b, c, d);
        indices.push(plane + a, plane + b, plane + c, plane + b, plane + d, plane + c);
      } else {
        indices.push(a, b, c, b, d, c);
        indices.push(plane + a, plane + c, plane + b, plane + b, plane + c, plane + d);
      }
    }
  }

  // Watertight stitch around all 4 edges (crest, lower scalloped edge, poll end, withers end)
  const stitch = (t0: number, t1: number, b0: number, b1: number, rev: boolean) => {
    if (rev) indices.push(t0, b0, t1, t1, b0, b1);
    else indices.push(t0, t1, b0, t1, b1, b0);
  };
  for (let iu = 0; iu < segU; iu++) {
    const r0 = iu * ring;
    const r1 = (iu + 1) * ring;
    stitch(r0, r1, plane + r0, plane + r1, flipOuter);
    const e0 = r0 + segV;
    const e1 = r1 + segV;
    stitch(e0, e1, plane + e0, plane + e1, !flipOuter);
  }
  for (let iv = 0; iv < segV; iv++) {
    stitch(iv, iv + 1, plane + iv, plane + iv + 1, !flipOuter);
    const w0 = segU * ring + iv;
    stitch(w0, w0 + 1, plane + w0, plane + w0 + 1, flipOuter);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Memahat EKOR KUDA UTUH MENGALIR SILKY (`Unified Sculpted Tail Plume`, 42×32) dengan Parallel Transport!
 * - Satu massa ekor penuh bergaya Pixar / Spirit / Zelda yang melengkung S halus dari pangkal ekor
 *   hingga ujung runcing kaligrafis (ZERO tentakel terpisah, ZERO cakar melintir!).
 */
export function buildSculptedTailPlumeGeometry(opts: {
  points: THREE.Vector3[];
  widthBase: number;
  widthMax: number;
  depthBase: number;
  depthMax: number;
  peakAt?: number;
  tipTaperExp?: number;
  cropped?: boolean;
  mainHex: number;
  highlightHex: number;
}): THREE.BufferGeometry {
  const {
    points,
    widthBase,
    widthMax,
    depthBase,
    depthMax,
    peakAt = 0.42,
    tipTaperExp = 0.88,
    cropped = false,
    mainHex,
    highlightHex,
  } = opts;

  const lengthSegs = 40;
  const radialSegs = 32;
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.45);
  // Tail arches backward (-Z) then drops (-Y); initial outward normal = (0, +1, 0) (top of tail dock!)
  const frames = computeParallelFrames(curve, lengthSegs, new THREE.Vector3(0, 1, 0));

  const cRoot = new THREE.Color(mainHex).multiplyScalar(0.84);
  const cMid = new THREE.Color(mainHex);
  const cHi = new THREE.Color(highlightHex);
  const cGroove = new THREE.Color();
  const cRidge = new THREE.Color();
  const cOut = new THREE.Color();

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= lengthSegs; r++) {
    const u = r / lengthSegs;
    const f = frames[r];

    let wEnv: number;
    let dEnv: number;
    if (u < peakAt) {
      const k = u / Math.max(0.01, peakAt);
      const sk = k * k * (3 - 2 * k);
      wEnv = THREE.MathUtils.lerp(widthBase, widthMax, sk);
      dEnv = THREE.MathUtils.lerp(depthBase, depthMax, sk);
    } else if (cropped) {
      // Crisp neatly trimmed hunter tail: holds volume almost to the end then bevels cleanly!
      const k = (u - peakAt) / Math.max(0.01, 1 - peakAt);
      const env = k < 0.78 ? THREE.MathUtils.lerp(1.0, 0.82, k / 0.78) : THREE.MathUtils.lerp(0.82, 0.14, (k - 0.78) / 0.22);
      wEnv = widthMax * env;
      dEnv = depthMax * env;
    } else {
      const k = (u - peakAt) / Math.max(0.01, 1 - peakAt);
      // Graceful teardrop sweep into silky calligraphic brush point!
      const env = Math.pow(Math.max(0, 1 - k), tipTaperExp);
      wEnv = Math.max(0.0025, widthMax * env);
      dEnv = Math.max(0.0020, depthMax * env * (1 - 0.15 * k));
    }

    if (u < 0.30) cRidge.copy(cRoot).lerp(cMid, u / 0.30);
    else cRidge.copy(cMid).lerp(cHi, (u - 0.30) / 0.70);
    cGroove.copy(cRidge).multiplyScalar(0.84);

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const ang = v * Math.PI * 2;
      const ca = Math.cos(ang); // +1 = outer dorsal curve of tail (+norm), -1 = inner belly facing hindquarters
      const sa = Math.sin(ang); // ±1 = left/right sides of tail (+binorm)

      // Smooth flowing hair-flow channels sculpted gently into the plume surface (zero jagged spikes!)
      const flowShift = u * 1.4;
      const groove5 = Math.cos(ang * 5 + flowShift) * 0.55;
      const groove8 = Math.cos(ang * 8 - flowShift * 0.8) * 0.30;
      const flute = (groove5 + groove8) * Math.sin(u * Math.PI) * 0.085;

      // Gently concave inner side cupping the hindquarters + plump silky outer arch
      const innerFlatten = ca < 0 ? 0.68 : 1.04;
      // Subtle calligraphic bevel near sides so silhouette reads like real brushed horsehair
      const lx = sa * wEnv * (1 + flute * 0.8);
      const ly = ca * dEnv * innerFlatten * (1 + flute);

      positions.push(
        f.pos.x + f.binorm.x * lx + f.norm.x * ly,
        f.pos.y + f.binorm.y * lx + f.norm.y * ly,
        f.pos.z + f.binorm.z * lx + f.norm.z * ly
      );

      // Silky sheen along the outer arch + crisp soft groove shading
      const archSheen = Math.exp(-Math.pow((u - 0.24) / 0.20, 2)) * 0.25 * Math.max(0, ca);
      const shadeT = THREE.MathUtils.clamp(0.46 + 0.30 * ca + 0.22 * (groove5 + groove8) + archSheen, 0, 1);
      cOut.copy(cGroove).lerp(cRidge, shadeT);
      colors.push(cOut.r, cOut.g, cOut.b);
      uvs.push(v, u);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < lengthSegs; r++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = r * stride + j;
      const b = a + 1;
      const c = (r + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Dock & tip caps
  const sIdx = positions.length / 3;
  positions.push(frames[0].pos.x, frames[0].pos.y, frames[0].pos.z);
  colors.push(cRoot.r, cRoot.g, cRoot.b);
  uvs.push(0.5, 0);
  for (let j = 0; j < radialSegs; j++) indices.push(sIdx, j, j + 1);

  const eIdx = positions.length / 3;
  const pEnd = frames[lengthSegs].pos;
  positions.push(pEnd.x, pEnd.y, pEnd.z);
  colors.push(cHi.r, cHi.g, cHi.b);
  uvs.push(0.5, 1);
  const lastRing = lengthSegs * stride;
  for (let j = 0; j < radialSegs; j++) indices.push(eIdx, lastRing + j + 1, lastRing + j);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Memahat KEPANG SEJATI 3 UNTAIAN SALING MENYILANG (`True 3-Strand Interwoven Plait`!)
 * Menggunakan persamaan lissajous/braid matematis sejati (`x = A sin(t)`, `y = B sin(2t)`) untuk 3 untai terpisah
 * yang beranyam mulus sepanjang kurva Parallel Transport (ZERO gumpalan, ZERO gimbal flip!).
 */
export function buildContinuousBraidGeometry(opts: {
  points: THREE.Vector3[];
  radiusTop: number;
  radiusBot: number;
  weaves: number;
  mainHex: number;
  highlightHex: number;
  lengthSegs?: number;
  radialSegs?: number;
  initNormal?: THREE.Vector3;
}): THREE.BufferGeometry {
  const {
    points,
    radiusTop,
    radiusBot,
    weaves,
    mainHex,
    highlightHex,
    lengthSegs = 44,
    radialSegs = 12,
    initNormal = new THREE.Vector3(0, 1, 0),
  } = opts;

  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.45);
  const frames = computeParallelFrames(curve, lengthSegs, initNormal);

  const cDeep = new THREE.Color(mainHex).multiplyScalar(0.80);
  const cMid = new THREE.Color(mainHex);
  const cHi = new THREE.Color(highlightHex);
  const cOut = new THREE.Color();

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Build 3 authentic interlocking braid strands merged into ONE watertight BufferGeometry!
  const strandPhaseOffsets = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
  const sCenter = new THREE.Vector3();
  const sTan = new THREE.Vector3();
  const sNorm = new THREE.Vector3();
  const sBinorm = new THREE.Vector3();

  for (let sIdx = 0; sIdx < 3; sIdx++) {
    const ph0 = strandPhaseOffsets[sIdx];
    const baseVertex = positions.length / 3;

    // Precompute strand centerline points so tangent is exact along the braided weave!
    const strandPts: THREE.Vector3[] = [];
    const strandRad: number[] = [];
    const strandDepth: number[] = [];

    for (let r = 0; r <= lengthSegs; r++) {
      const u = r / lengthSegs;
      const f = frames[r];
      const braidR = THREE.MathUtils.lerp(radiusTop, radiusBot, Math.pow(u, 0.85));
      const t = u * weaves * Math.PI * 2 + ph0;

      // Authentic 3-strand braid figure-8 crossing equation!
      // Left-right oscillation (`sin(t)`) paired with double-frequency over-under weave (`sin(2t)`):
      // Every strand genuinely crosses OVER one strand then UNDER the next!
      const ox = Math.sin(t) * braidR * 0.72;
      const oy = Math.sin(2 * t) * braidR * 0.34;
      strandPts.push(
        new THREE.Vector3(
          f.pos.x + f.binorm.x * ox + f.norm.x * oy,
          f.pos.y + f.binorm.y * ox + f.norm.y * oy,
          f.pos.z + f.binorm.z * ox + f.norm.z * oy
        )
      );
      strandRad.push(braidR * 0.54);
      strandDepth.push(Math.sin(2 * t)); // +1 when crossing on top (bright), -1 when tucked under (shadow)
    }

    for (let r = 0; r <= lengthSegs; r++) {
      const u = r / lengthSegs;
      const f = frames[r];
      sCenter.copy(strandPts[r]);
      if (r === 0) sTan.subVectors(strandPts[1], strandPts[0]).normalize();
      else if (r === lengthSegs) sTan.subVectors(strandPts[r], strandPts[r - 1]).normalize();
      else sTan.subVectors(strandPts[r + 1], strandPts[r - 1]).normalize();

      sNorm.copy(f.norm);
      sNorm.addScaledVector(sTan, -sNorm.dot(sTan)).normalize();
      sBinorm.crossVectors(sNorm, sTan).normalize();

      const sr = strandRad[r];
      const overUnder = strandDepth[r]; // -1..+1

      for (let j = 0; j <= radialSegs; j++) {
        const v = j / radialSegs;
        const ang = v * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);

        // Slightly flattened silky hair strand cross section
        const lx = sa * sr * 1.12;
        const ly = ca * sr * 0.90;
        positions.push(
          sCenter.x + sBinorm.x * lx + sNorm.x * ly,
          sCenter.y + sBinorm.y * lx + sNorm.y * ly,
          sCenter.z + sBinorm.z * lx + sNorm.z * ly
        );

        const shade = THREE.MathUtils.clamp(0.45 + 0.25 * overUnder + 0.24 * ca + sIdx * 0.04, 0, 1);
        if (shade < 0.48) cOut.copy(cDeep).lerp(cMid, shade / 0.48);
        else cOut.copy(cMid).lerp(cHi, (shade - 0.48) / 0.52);
        colors.push(cOut.r, cOut.g, cOut.b);
        uvs.push(v, u);
      }
    }

    const stride = radialSegs + 1;
    for (let r = 0; r < lengthSegs; r++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = baseVertex + r * stride + j;
        const b = a + 1;
        const c = baseVertex + (r + 1) * stride + j;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Memahat Surai Mohawk / Roached Mane tajam melengkung persis di puncak leher kuda
 * dengan bilah ramping berukir alur rambut dan alas tertutup rapi.
 */
export function buildSculptedMohawkGeometry(
  neckLen: number,
  mainHex: number,
  highlightHex: number
): THREE.BufferGeometry {
  const cRoot = new THREE.Color(mainHex).multiplyScalar(0.84);
  const cMid = new THREE.Color(mainHex);
  const cTip = new THREE.Color(highlightHex);
  const cOut = new THREE.Color();

  const segU = 32; // poll -> withers
  const segV = 16; // base-right -> sharp crest -> base-left
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU;
    // Extend all the way up behind the occiput (`neckLen * 1.26`) so it merges seamlessly into head's Mohawk Crown Fin!
    const y = THREE.MathUtils.lerp(neckLen * 1.26, 0.045, u);
    const pollCurve = Math.pow(Math.max(0, 1 - u / 0.24), 1.6);
    const zCenter = THREE.MathUtils.lerp(0.022, -0.002, u) + pollCurve * 0.020;
    const ryCrest = THREE.MathUtils.lerp(0.112, 0.186, Math.pow(u, 0.82));
    const zRoot = zCenter - ryCrest + 0.004;

    // Keep height proud right up into the poll (`u=0`) instead of dropping to zero below the ears!
    const witherArch = Math.sin(Math.min(1, u * 0.72 + 0.28) * Math.PI);
    const height = (0.022 + 0.088 * Math.pow(Math.max(0, witherArch), 0.56)) * (1 + 0.055 * Math.sin(u * 42));
    const halfThickBase = 0.020 + 0.011 * witherArch;
    const rib = Math.sin(u * Math.PI * 22);

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const s = (v - 0.5) * 2; // -1 .. +1
      const hFrac = 1 - Math.abs(s);
      const hCurve = Math.pow(hFrac, 0.65);
      const bladeX = Math.sign(s) * Math.pow(Math.abs(s), 0.72) * halfThickBase * (1 - 0.78 * hCurve) * (1 + 0.10 * rib * hCurve);
      const bladeZ = zRoot - height * hCurve;
      const bladeY = y + height * 0.22 * hCurve;

      positions.push(bladeX, bladeY, bladeZ);

      const tCol = THREE.MathUtils.clamp(hCurve * 0.85 + rib * 0.08, 0, 1);
      if (tCol < 0.45) cOut.copy(cRoot).lerp(cMid, tCol / 0.45);
      else cOut.copy(cMid).lerp(cTip, (tCol - 0.45) / 0.55);
      colors.push(cOut.r, cOut.g, cOut.b);
      uvs.push(v, u);
    }
  }

  const stride = segV + 1;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = (iu + 1) * stride + iv;
      const d = c + 1;
      // iu increases (-Y), iv increases (+X along base) -> (a, c, b) normal faces -Z (outward crest)!
      // Check: at crest (iv=8), T_u = (0,-1,0), T_v = (+1,0,0) -> T_u × T_v = (0,0,+1) inward!
      // T_v × T_u = (0,0,-1) OUTWARD (-Z)! Triangle (a, b, c) -> (b-a)×(c-a) = T_v × T_u = OUTWARD!
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Memahat Mahkota Rambut Puncak Kepala (`Poll Crown Crest`, di ruang lokal `headGroup`):
 * Membentang utuh dari tengkuk belakang kepala (`z = -0.118`) -> NAIK MELEWATI PUNCAK KEPALA
 * DI ANTARA KEDUA TELINGA (`z = -0.025, y = 0.17+`, pas di antara `earLeft/Right` `±0.076`) ->
 * mengalir mulus menyambung ke poni dahi (`forelock`) sehingga TIDAK PERNAH ada area kepala botak!
 */
export function buildSculptedPollCrownGeometry(opts: {
  mode: 'drape' | 'mohawk' | 'braidCrest';
  mainHex: number;
  highlightHex: number;
}): THREE.BufferGeometry {
  const { mode, mainHex, highlightHex } = opts;
  const cRoot = new THREE.Color(mainHex).multiplyScalar(0.84);
  const cMid = new THREE.Color(mainHex);
  const cHi = new THREE.Color(highlightHex);
  const cOut = new THREE.Color();

  // Continuous arch spline over the horse's cranium (back of skull -> poll between ears -> brow forehead)
  const isMohawk = mode === 'mohawk';
  const isBraid = mode === 'braidCrest';

  const spinePts = isMohawk
    ? [
        new THREE.Vector3(0, 0.068, -0.130),
        new THREE.Vector3(0, 0.138, -0.098),
        new THREE.Vector3(0, 0.166, -0.045),
        new THREE.Vector3(0, 0.162, 0.012),
        new THREE.Vector3(0, 0.138, 0.068),
        new THREE.Vector3(0, 0.102, 0.112),
      ]
    : [
        new THREE.Vector3(0, 0.082, -0.122),
        new THREE.Vector3(0, 0.142, -0.094),
        new THREE.Vector3(0, 0.166, -0.045),
        new THREE.Vector3(0, 0.164, 0.008),
        new THREE.Vector3(0, 0.146, 0.056),
      ];

  const curve = new THREE.CatmullRomCurve3(spinePts, false, 'catmullrom', 0.45);
  const segU = 26;
  const segV = 16;
  const frames = computeParallelFrames(curve, segU, new THREE.Vector3(0, 0.4, -0.9).normalize());

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= segU; r++) {
    const u = r / segU;
    const f = frames[r];
    // Keep crown nestled snugly BETWEEN both ears (`x = ±0.046`, ears start at `±0.048`!)
    // and fan slightly wider behind the ears (`u < 0.35`) to fuse seamlessly with the neck mane!
    const behindEars = Math.pow(Math.max(0, 1 - u / 0.40), 1.4);
    const tipTaper = 1 - Math.pow(Math.max(0, (u - 0.65) / 0.35), 1.35) * (isMohawk ? 0.90 : 0.48);

    const halfW = isMohawk
      ? (0.022 + behindEars * 0.008) * tipTaper
      : isBraid
        ? (0.026 + behindEars * 0.008) * tipTaper
        : (0.044 + behindEars * 0.014) * tipTaper;

    // For mohawk: proud arched crest over poll (`u ~ 0.15..0.48`), then sleek sharp taper down forehead (`u > 0.50`)!
    const mohawkFrontTaper = 1 - THREE.MathUtils.smoothstep(u, 0.48, 1.0) * 0.86;
    const archH = isMohawk
      ? (0.072 + 0.016 * Math.sin(Math.min(1, u * 1.4) * Math.PI)) * mohawkFrontTaper
      : isBraid
        ? 0.022 * tipTaper
        : (0.036 + 0.010 * Math.sin(u * Math.PI)) * tipTaper;

    const rib = Math.sin(u * Math.PI * (isMohawk ? 18 : 10));

    for (let j = 0; j <= segV; j++) {
      const v = j / segV;
      const ang = v * Math.PI * 2;
      const ca = Math.cos(ang); // +1 outer crest (+norm), -1 embedded underside (-norm)
      const sa = Math.sin(ang); // ±1 left/right sides (+binorm)

      let lx: number;
      let ly: number;
      if (isMohawk) {
        // Sharp proud wedge fin arching seamlessly from neck mohawk right over top of head!
        const crestFactor = Math.max(0, ca);
        lx = sa * halfW * (1 - 0.72 * Math.pow(crestFactor, 0.75)) * (1 + 0.08 * rib * crestFactor);
        ly = ca >= 0 ? Math.pow(ca, 0.68) * archH * (1 + 0.05 * rib) : ca * 0.014;
      } else {
        // Plush domed sculpted hair cap sweeping cleanly over poll between ears (slightly skewed to +X mane side!)
        const flute = Math.cos(ang * 4 + u * 2.0) * 0.08 * Math.max(0, ca);
        const sideBias = !isBraid && u < 0.65 ? 0.008 * (1 - u / 0.65) : 0;
        lx = sa * halfW * (1 + flute) + sideBias;
        ly = ca >= 0 ? Math.pow(ca, 0.75) * archH * (1 + flute) : ca * 0.016;
      }

      positions.push(
        f.pos.x + f.binorm.x * lx + f.norm.x * ly,
        f.pos.y + f.binorm.y * lx + f.norm.y * ly,
        f.pos.z + f.binorm.z * lx + f.norm.z * ly
      );

      const shadeT = THREE.MathUtils.clamp(0.32 + 0.55 * Math.max(0, ca) + rib * 0.08, 0, 1);
      if (shadeT < 0.45) cOut.copy(cRoot).lerp(cMid, shadeT / 0.45);
      else cOut.copy(cMid).lerp(cHi, (shadeT - 0.45) / 0.55);
      colors.push(cOut.r, cOut.g, cOut.b);
      uvs.push(v, u);
    }
  }

  const stride = segV + 1;
  for (let r = 0; r < segU; r++) {
    for (let j = 0; j < segV; j++) {
      const a = r * stride + j;
      const b = a + 1;
      const c = (r + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Watertight end caps
  const sIdx = positions.length / 3;
  positions.push(frames[0].pos.x, frames[0].pos.y, frames[0].pos.z);
  colors.push(cRoot.r, cRoot.g, cRoot.b);
  uvs.push(0.5, 0);
  for (let j = 0; j < segV; j++) indices.push(sIdx, j, j + 1);

  const eIdx = positions.length / 3;
  const pEnd = frames[segU].pos;
  positions.push(pEnd.x, pEnd.y, pEnd.z);
  colors.push(cHi.r, cHi.g, cHi.b);
  uvs.push(0.5, 1);
  const lastRing = segU * stride;
  for (let j = 0; j < segV; j++) indices.push(eIdx, lastRing + j + 1, lastRing + j);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* ═══════════════════════ 4. PAHAT TACK KULIT 3D BERKONTUR & WATERTIGHT ═══════════════════════ */

/**
 * Memahat sayap/skirt pelana 3D melengkung mengikuti kontur barrel kuda (`rx`, `ry`),
 * dengan tepi membulat / scalloped dan pinggiran tertutup rapat (ZERO BoxGeometry datar!).
 */
export function buildContouredSkirtGeometry(opts: {
  side: 1 | -1;
  zFront: number;
  zBack: number;
  angTop: number;
  angBot: number;
  rounded: number;
  scalloped?: boolean;
  thick?: number;
  radiusOffset?: number;
}): THREE.BufferGeometry {
  const {
    side,
    zFront,
    zBack,
    angTop,
    angBot,
    rounded,
    scalloped = false,
    thick = 0.011,
    radiusOffset = 0.018,
  } = opts;

  const segU = 16;
  const segV = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const evalPt = (u: number, v: number, outOff: number): [number, number, number] => {
    const vn = v * 2 - 1;
    const cornerCut = Math.pow(Math.abs(vn), 2.4) * rounded * Math.pow(u, 1.35);
    const effU = Math.max(0, u * (1 - cornerCut * 0.44));
    const scallopMod = scalloped ? Math.sin(v * Math.PI * 3) * 0.035 * u : 0;

    const ang = side * THREE.MathUtils.lerp(angTop, angBot + scallopMod, effU);
    const z = THREE.MathUtils.lerp(zBack, zFront, v);
    const backLift = 0.018 + 0.015 * Math.pow((z - 0.01) / 0.22, 2);
    const rx = 0.228 + radiusOffset + outOff;
    const ry = 0.232 + radiusOffset + outOff;
    const x = Math.sin(ang) * rx;
    const y = backLift + Math.cos(ang) * ry;
    return [x, y, z];
  };

  for (const layer of [1, -1]) {
    const off = layer > 0 ? thick * 0.5 : -thick * 0.5;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const [x, y, z] = evalPt(u, v, off);
        positions.push(x, y, z);
        uvs.push(v, u);
      }
    }
  }

  const ring = segU + 1;
  const plane = (segV + 1) * ring;
  const flipOuter = side < 0;

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * ring + iu;
      const b = a + 1;
      const c = (iv + 1) * ring + iu;
      const d = c + 1;
      if (flipOuter) {
        indices.push(a, b, c, b, d, c);
        indices.push(plane + a, plane + c, plane + b, plane + b, plane + c, plane + d);
      } else {
        indices.push(a, c, b, b, c, d);
        indices.push(plane + a, plane + b, plane + c, plane + b, plane + d, plane + c);
      }
    }
  }

  const stitchEdge = (t0: number, t1: number, b0: number, b1: number, rev: boolean) => {
    if (rev) indices.push(t0, b0, t1, t1, b0, b1);
    else indices.push(t0, t1, b0, t1, b1, b0);
  };
  for (let iu = 0; iu < segU; iu++) {
    stitchEdge(iu, iu + 1, plane + iu, plane + iu + 1, flipOuter);
    const f0 = segV * ring + iu;
    stitchEdge(f0, f0 + 1, plane + f0, plane + f0 + 1, !flipOuter);
  }
  for (let iv = 0; iv < segV; iv++) {
    const r0 = iv * ring;
    const r1 = (iv + 1) * ring;
    stitchEdge(r0, r1, plane + r0, plane + r1, !flipOuter);
    const l0 = r0 + segU;
    const l1 = r1 + segU;
    stitchEdge(l0, l1, plane + l0, plane + l1, flipOuter);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Memahat Tanduk Pelana berlekuk cekung halus via LatheGeometry 26 segmen. */
export function buildSculptedHornGeometry(variant: 'classic' | 'metalCap' | 'roping'): {
  neckGeo: THREE.BufferGeometry;
  capGeo: THREE.BufferGeometry;
} {
  if (variant === 'roping') {
    const neckPts = [
      new THREE.Vector2(0.036, 0.0),
      new THREE.Vector2(0.030, 0.018),
      new THREE.Vector2(0.028, 0.042),
      new THREE.Vector2(0.032, 0.062),
    ];
    const capPts = [
      new THREE.Vector2(0.030, 0.058),
      new THREE.Vector2(0.045, 0.067),
      new THREE.Vector2(0.046, 0.078),
      new THREE.Vector2(0.036, 0.086),
      new THREE.Vector2(0.0, 0.089),
    ];
    return {
      neckGeo: new THREE.LatheGeometry(neckPts, 26),
      capGeo: new THREE.LatheGeometry(capPts, 26),
    };
  }

  const neckPts = [
    new THREE.Vector2(0.031, 0.0),
    new THREE.Vector2(0.023, 0.018),
    new THREE.Vector2(0.019, 0.042),
    new THREE.Vector2(0.023, 0.064),
  ];
  const capPts =
    variant === 'metalCap'
      ? [
          new THREE.Vector2(0.022, 0.060),
          new THREE.Vector2(0.039, 0.071),
          new THREE.Vector2(0.040, 0.080),
          new THREE.Vector2(0.029, 0.092),
          new THREE.Vector2(0.0, 0.096),
        ]
      : [
          new THREE.Vector2(0.022, 0.060),
          new THREE.Vector2(0.037, 0.070),
          new THREE.Vector2(0.038, 0.079),
          new THREE.Vector2(0.026, 0.086),
          new THREE.Vector2(0.0, 0.088),
        ];

  return {
    neckGeo: new THREE.LatheGeometry(neckPts, 26),
    capGeo: new THREE.LatheGeometry(capPts, 26),
  };
}

/** Memahat Tudung Sanggurdi Tapadero berbentuk almond organik + tepi tertutup rapat (ZERO ConeGeometry!). */
export function buildTapaderoHoodGeometry(): THREE.BufferGeometry {
  const segU = 16;
  const segV = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const evalHood = (u: number, v: number, thickOff: number): [number, number, number] => {
    const ang = (v - 0.5) * Math.PI * 1.06;
    const taper = Math.pow(Math.max(0.002, 1 - u), 0.62);
    const halfW = (0.046 + thickOff) * taper;
    const archH = (0.072 + thickOff) * Math.pow(Math.max(0.002, 1 - u * 0.88), 0.72);
    const z = 0.010 + u * 0.122;
    const ridgeSpine = Math.exp(-ang * ang * 8) * 0.006 * (1 - u * 0.5);
    const x = Math.sin(ang) * halfW;
    const y = -0.252 + Math.max(0, Math.cos(ang)) * (archH + ridgeSpine) - u * u * 0.012;
    return [x, y, z];
  };

  for (const off of [0.004, -0.004]) {
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      for (let iv = 0; iv <= segV; iv++) {
        const v = iv / segV;
        const [x, y, z] = evalHood(u, v, off);
        positions.push(x, y, z);
        uvs.push(v, u);
      }
    }
  }

  const ring = segV + 1;
  const plane = (segU + 1) * ring;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * ring + iv;
      const b = a + 1;
      const c = (iu + 1) * ring + iv;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
      indices.push(plane + a, plane + b, plane + c, plane + b, plane + d, plane + c);
    }
  }
  // Stitch rear rim & bottom sole edges watertight
  for (let iv = 0; iv < segV; iv++) {
    indices.push(iv, iv + 1, plane + iv, iv + 1, plane + iv + 1, plane + iv);
  }
  for (let iu = 0; iu < segU; iu++) {
    const l0 = iu * ring;
    const l1 = (iu + 1) * ring;
    indices.push(l0, plane + l0, l1, l1, plane + l0, plane + l1);
    const r0 = l0 + segV;
    const r1 = l1 + segV;
    indices.push(r0, r1, plane + r0, r1, plane + r1, plane + r0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Memahat Fender Kulit Kaki Sanggurdi melengkung melebar rapi & tertutup solid (ZERO BoxGeometry!). */
export function buildCurvedFenderGeometry(side: 1 | -1, wide = false): THREE.BufferGeometry {
  const segY = 14;
  const segZ = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const halfT = 0.0065;

  const evalPt = (uy: number, uz: number, offX: number): [number, number, number] => {
    const y = THREE.MathUtils.lerp(0.014, -0.196, uy);
    const bell = Math.sin(uy * Math.PI);
    const halfZ = (wide ? 0.034 : 0.025) + bell * (wide ? 0.026 : 0.019);
    const z = (uz - 0.5) * 2 * halfZ - bell * 0.010;
    const xCurve = side * (0.006 + Math.sin(uy * Math.PI * 0.72) * 0.009) + offX;
    return [xCurve, y, z];
  };

  for (const offX of [side * halfT, -side * halfT]) {
    for (let iy = 0; iy <= segY; iy++) {
      const uy = iy / segY;
      for (let iz = 0; iz <= segZ; iz++) {
        const uz = iz / segZ;
        const [x, y, z] = evalPt(uy, uz, offX);
        positions.push(x, y, z);
        uvs.push(uz, uy);
      }
    }
  }

  const ring = segZ + 1;
  const plane = (segY + 1) * ring;
  const flip = side < 0;
  for (let iy = 0; iy < segY; iy++) {
    for (let iz = 0; iz < segZ; iz++) {
      const a = iy * ring + iz;
      const b = a + 1;
      const c = (iy + 1) * ring + iz;
      const d = c + 1;
      if (flip) {
        indices.push(a, c, b, b, c, d);
        indices.push(plane + a, plane + b, plane + c, plane + b, plane + d, plane + c);
      } else {
        indices.push(a, b, c, b, d, c);
        indices.push(plane + a, plane + c, plane + b, plane + b, plane + c, plane + d);
      }
    }
  }
  // Stitch 4 perimeter edges watertight
  const stitch = (t0: number, t1: number, b0: number, b1: number, rev: boolean) => {
    if (rev) indices.push(t0, b0, t1, t1, b0, b1);
    else indices.push(t0, t1, b0, t1, b1, b0);
  };
  for (let iz = 0; iz < segZ; iz++) {
    stitch(iz, iz + 1, plane + iz, plane + iz + 1, !flip);
    const bot0 = segY * ring + iz;
    stitch(bot0, bot0 + 1, plane + bot0, plane + bot0 + 1, flip);
  }
  for (let iy = 0; iy < segY; iy++) {
    const bk0 = iy * ring;
    const bk1 = (iy + 1) * ring;
    stitch(bk0, bk1, plane + bk0, plane + bk1, flip);
    const fr0 = bk0 + segZ;
    const fr1 = bk1 + segZ;
    stitch(fr0, fr1, plane + fr0, plane + fr1, !flip);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Memahat Kantung Saddlebag Kulit Empuk (Pillowed Superellipsoid — ZERO BoxGeometry!). */
export function buildPillowedPouchGeometry(
  thickX: number,
  heightY: number,
  widthZ: number
): THREE.BufferGeometry {
  const segU = 22;
  const segV = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const phi = (v - 0.5) * Math.PI;
    const cp = Math.cos(phi);
    const sp = Math.sin(phi);
    const yNorm = Math.sign(sp) * Math.pow(Math.abs(sp), 0.58);
    const sag = 1 + 0.14 * Math.max(0, -yNorm);
    const rFactor = Math.pow(Math.max(0, cp), 0.55) * sag;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = u * Math.PI * 2;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);

      const xNorm = Math.sign(ct) * Math.pow(Math.abs(ct), 0.62) * rFactor;
      const zNorm = Math.sign(st) * Math.pow(Math.abs(st), 0.52) * rFactor;

      positions.push(xNorm * thickX * 0.5, yNorm * heightY * 0.5, zNorm * widthZ * 0.5);
      uvs.push(u, v);
    }
  }

  const ring = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * ring + iu;
      const b = a + 1;
      const c = (iv + 1) * ring + iu;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Memahat tutup (Flap) melengkung saddlebag watertight dengan ujung membulat lembut. */
export function buildCurvedBagFlapGeometry(
  side: 1 | -1,
  thickX: number,
  heightY: number,
  widthZ: number
): THREE.BufferGeometry {
  const segU = 14;
  const segV = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pad = 0.009;

  const evalPt = (u: number, v: number, outOff: number): [number, number, number] => {
    const vn = v * 2 - 1;
    const archRound = Math.pow(Math.abs(vn), 2.2) * 0.34 * u;
    const effU = Math.max(0, u - archRound);
    const z = vn * (widthZ * 0.54);
    const ang = effU * Math.PI * 0.62;
    const x = side * ((thickX * 0.5 + 0.014 + outOff) * Math.sin(ang));
    const y = heightY * 0.45 + (0.024 + outOff) * Math.cos(ang) - effU * heightY * 0.50;
    return [x, y, z];
  };

  for (const off of [pad * 0.5, -pad * 0.5]) {
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const [x, y, z] = evalPt(u, v, off);
        positions.push(x, y, z);
        uvs.push(v, u);
      }
    }
  }

  const ring = segU + 1;
  const plane = (segV + 1) * ring;
  const flip = side < 0;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * ring + iu;
      const b = a + 1;
      const c = (iv + 1) * ring + iu;
      const d = c + 1;
      if (flip) {
        indices.push(a, b, c, b, d, c);
        indices.push(plane + a, plane + c, plane + b, plane + b, plane + c, plane + d);
      } else {
        indices.push(a, c, b, b, c, d);
        indices.push(plane + a, plane + b, plane + c, plane + b, plane + d, plane + c);
      }
    }
  }
  // Watertight perimeter edges
  const stitch = (t0: number, t1: number, b0: number, b1: number, rev: boolean) => {
    if (rev) indices.push(t0, b0, t1, t1, b0, b1);
    else indices.push(t0, t1, b0, t1, b1, b0);
  };
  for (let iu = 0; iu < segU; iu++) {
    stitch(iu, iu + 1, plane + iu, plane + iu + 1, flip);
    const f0 = segV * ring + iu;
    stitch(f0, f0 + 1, plane + f0, plane + f0 + 1, !flip);
  }
  for (let iv = 0; iv < segV; iv++) {
    const r0 = iv * ring;
    const r1 = (iv + 1) * ring;
    stitch(r0, r1, plane + r0, plane + r1, !flip);
    const l0 = r0 + segU;
    const l1 = r1 + segU;
    stitch(l0, l1, plane + l0, plane + l1, flip);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Memahat Gulungan Bedroll Terjepit Tali (Cinched Hourglass Roll via LatheGeometry 36×28). */
export function buildCinchedBedrollGeometry(baseRadius: number, length: number, shaggy = false): THREE.BufferGeometry {
  const halfLen = length * 0.5;
  const pts: THREE.Vector2[] = [];
  const steps = 36;
  pts.push(new THREE.Vector2(0.001, -halfLen + 0.012));
  pts.push(new THREE.Vector2(baseRadius * 0.55, -halfLen + 0.004));
  pts.push(new THREE.Vector2(baseRadius * 0.88, -halfLen));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = THREE.MathUtils.lerp(-halfLen, halfLen, t);
    const norm = Math.abs(y) / halfLen;
    const dStrap = Math.min(Math.abs(y - 0.098), Math.abs(y + 0.098));
    const pinch = Math.exp(-(dStrap * dStrap) / (0.022 * 0.022)) * 0.17;
    const endFlare = Math.pow(norm, 3) * 0.06;
    const organicWave = Math.sin(t * Math.PI * (shaggy ? 16 : 6)) * (shaggy ? 0.055 : 0.022);
    const r = baseRadius * (1.03 - pinch + endFlare + organicWave);
    pts.push(new THREE.Vector2(r, y));
  }

  pts.push(new THREE.Vector2(baseRadius * 0.88, halfLen));
  pts.push(new THREE.Vector2(baseRadius * 0.55, halfLen - 0.004));
  pts.push(new THREE.Vector2(0.001, halfLen - 0.012));

  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

/**
 * Memahat Tali Kulit Pipih Berkontur (`Flat Beveled Leather Strap`) di sepanjang kurva 3D
 * agar tali bridle menempel pipih di tengkorak kuda (BUKAN cacing bulat!).
 */
export function buildFlatStrapGeometry(
  points: THREE.Vector3[],
  halfWidth: number,
  halfThick: number,
  segs = 22,
  closed = false,
  centerRef = new THREE.Vector3(0, 0, 0.07)
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.4);
  const radial = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const cPt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const outDir = new THREE.Vector3();
  const side = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    curve.getPoint(u, cPt);
    curve.getTangent(u, tan).normalize();

    outDir.subVectors(cPt, centerRef);
    outDir.addScaledVector(tan, -outDir.dot(tan));
    if (outDir.lengthSq() < 1e-6) outDir.set(0, 1, 0);
    outDir.normalize();
    side.crossVectors(outDir, tan).normalize();
    outDir.crossVectors(tan, side).normalize();

    for (let j = 0; j <= radial; j++) {
      const v = j / radial;
      const a = v * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const lx = Math.sign(sa) * Math.pow(Math.abs(sa), 0.55) * halfWidth;
      const ly = Math.sign(ca) * Math.pow(Math.abs(ca), 0.55) * halfThick;
      positions.push(
        cPt.x + side.x * lx + outDir.x * ly,
        cPt.y + side.y * lx + outDir.y * ly,
        cPt.z + side.z * lx + outDir.z * ly
      );
      uvs.push(v, u);
    }
  }

  const stride = radial + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Memahat Medali Concho Kubah Berbingkai (Domed Concho via LatheGeometry). */
export function buildDomedConchoGeometry(radius = 0.020): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius, 0.003),
    new THREE.Vector2(radius * 0.86, 0.0055),
    new THREE.Vector2(radius * 0.62, 0.0095),
    new THREE.Vector2(radius * 0.28, 0.0115),
    new THREE.Vector2(0, 0.012),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

/** Memahat Gesper Berongga 3D (Hollow Frame Buckle — BUKAN kotak padat!). */
export function buildHollowBuckleGroup(
  width: number,
  height: number,
  mat: THREE.Material,
  outlineMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const bar = Math.min(width, height) * 0.22;
  const parts: Array<[number, number, number, number, number, number]> = [
    [width, bar, bar, 0, height * 0.5 - bar * 0.5, 0],
    [width, bar, bar, 0, -height * 0.5 + bar * 0.5, 0],
    [bar, height, bar, -width * 0.5 + bar * 0.5, 0, 0],
    [bar, height, bar, width * 0.5 - bar * 0.5, 0, 0],
    [bar * 0.68, height * 0.72, bar * 0.68, 0, 0, bar * 0.25],
  ];
  for (const [sx, sy, sz, px, py, pz] of parts) {
    const geo = new THREE.BoxGeometry(sx, sy, sz);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.castShadow = true;
    const out = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.004, sy + 0.004, sz + 0.004), outlineMat);
    m.add(out);
    g.add(m);
  }
  return g;
}
