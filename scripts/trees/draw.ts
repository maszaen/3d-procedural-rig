/** Gambar kecil yang dilukis sendiri untuk `lab.ts`: bunga, gandum, alang-alang, teratai, penampang kayu, dan kulit kaktus. */
export type G = CanvasRenderingContext2D;
type Paint = (g: G, w: number, h: number) => void;
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const TAU = Math.PI * 2, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rgb = (r: number, g: number, b: number, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
type Tone = readonly [number, number, number];
const blend = (a: Tone, b: Tone, k: number, light = 1) => rgb(mix(a[0], b[0], k) * light, mix(a[1], b[1], k) * light, mix(a[2], b[2], k) * light);

/** Satu kelopak dari pusat ke atas, panjang `len`, lebar `wide`. `teeth` = ujung bergerigi. */
function petal(g: G, len: number, wide: number, base: Tone, tip: Tone, rnd: () => number, { teeth = 0, blunt = 0.72, veins = 7 } = {}) {
  const light = 0.88 + rnd() * 0.2, fill = g.createLinearGradient(0, 0, 0, -len);
  fill.addColorStop(0, blend(base, base, 0, light));
  fill.addColorStop(0.45, blend(base, tip, 0.75, light));
  fill.addColorStop(1, blend(tip, tip, 0, light));
  g.beginPath();
  g.moveTo(-wide * 0.12, 0);
  g.bezierCurveTo(-wide * 0.62, -len * 0.35, -wide * 0.62, -len * blunt * 1.1, -wide * 0.2, -len * 0.97);
  if (teeth) for (let i = 0; i <= teeth; i++) g.lineTo(mix(-wide * 0.34, wide * 0.34, i / teeth), -len * (i % 2 ? 0.86 : 1));
  else g.quadraticCurveTo(0, -len * 1.03, wide * 0.2, -len * 0.97);
  g.bezierCurveTo(wide * 0.62, -len * blunt * 1.1, wide * 0.62, -len * 0.35, wide * 0.12, 0);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.save();
  g.clip();
  for (let i = 0; i < veins; i++) {
    const x = mix(-0.42, 0.42, (i + 0.5) / veins) * wide;
    g.strokeStyle = i % 2 ? `rgba(255,255,255,${wide > len ? 0.05 : 0.16})` : 'rgba(30,20,30,.13)';
    g.lineWidth = Math.max(1, wide * 0.035);
    g.beginPath();
    g.moveTo(x * 0.3, 0);
    g.quadraticCurveTo(x * 1.5, -len * 0.5, x, -len);
    g.stroke();
  }
  g.restore();
}
/** Bunga dari atas: lingkaran kelopak, lalu pusatnya. */
const bloom = (seed: number, rings: Array<{ n: number; len: number; wide: number; base: Tone; tip: Tone; teeth?: number; blunt?: number }>, heart: { r: number; dark: Tone; light: Tone; dots: number }): Paint => (g, w) => {
  const rnd = seeded(seed), R = w / 2;
  g.translate(R, R);
  for (const ring of rings) {
    const turn = rnd() * TAU;
    for (let i = 0; i < ring.n; i++) {
      g.save();
      g.rotate(turn + ((i + (rnd() - 0.5) * 0.35) / ring.n) * TAU);
      g.shadowColor = 'rgba(20,10,10,.45)';
      g.shadowBlur = R * 0.045;
      petal(g, ring.len * R * mix(0.93, 1.02, rnd()), ring.wide * R, ring.base, ring.tip, rnd, ring);
      g.restore();
    }
  }
  g.shadowBlur = 0;
  const h = heart.r * R, fill = g.createRadialGradient(-h * 0.25, -h * 0.25, h * 0.1, 0, 0, h);
  fill.addColorStop(0, blend(heart.light, heart.light, 0));
  fill.addColorStop(1, blend(heart.dark, heart.dark, 0));
  g.fillStyle = fill;
  g.beginPath();
  g.arc(0, 0, h, 0, TAU);
  g.fill();
  for (let i = 0; i < heart.dots; i++) {
    const a = i * 2.39996, d = h * Math.sqrt((i + 0.5) / heart.dots);
    g.fillStyle = blend(heart.dark, heart.light, 0.35 + rnd() * 0.65, 0.8 + rnd() * 0.5);
    g.beginPath();
    g.arc(Math.cos(a) * d, Math.sin(a) * d, h * 0.075, 0, TAU);
    g.fill();
  }
};
export const BLOOMS: Record<string, Paint> = {
  daisy: bloom(3, [{ n: 19, len: 0.98, wide: 0.24, base: [205, 208, 196], tip: [250, 250, 246], blunt: 0.8 }, { n: 15, len: 0.86, wide: 0.22, base: [214, 214, 200], tip: [255, 254, 250], blunt: 0.8 }], { r: 0.25, dark: [196, 128, 16], light: [255, 212, 62], dots: 90 }),
  susan: bloom(5, [{ n: 13, len: 0.98, wide: 0.36, base: [206, 104, 8], tip: [250, 188, 32] }, { n: 9, len: 0.84, wide: 0.32, base: [196, 92, 6], tip: [255, 202, 48] }], { r: 0.24, dark: [38, 20, 12], light: [104, 60, 30], dots: 80 }),
  cornflower: bloom(9, [{ n: 11, len: 0.98, wide: 0.44, base: [58, 54, 150], tip: [84, 116, 226], teeth: 6 }, { n: 9, len: 0.66, wide: 0.34, base: [72, 44, 146], tip: [104, 130, 236], teeth: 4 }, { n: 9, len: 0.4, wide: 0.2, base: [92, 40, 140], tip: [150, 96, 206], teeth: 2 }], { r: 0.12, dark: [70, 24, 92], light: [168, 110, 200], dots: 26 }),
  poppy: bloom(14, [{ n: 3, len: 0.97, wide: 1.12, base: [120, 14, 10], tip: [222, 52, 26], blunt: 0.9 }, { n: 3, len: 0.86, wide: 1.02, base: [104, 10, 8], tip: [238, 70, 34], blunt: 0.9 }], { r: 0.17, dark: [24, 22, 16], light: [118, 122, 70], dots: 60 }),
};

/** Rumpun gandum masak: batang, daun kering, dan bulir berbulu. */
export const wheat: Paint = (g, w, h) => {
  const rnd = seeded(41);
  g.lineCap = 'round';
  for (let i = 0; i < 15; i++) {
    const x0 = w * mix(0.36, 0.64, rnd()), x1 = w * mix(0.08, 0.92, (i + rnd()) / 15), top = h * mix(0.05, 0.3, rnd()), tone = 0.78 + rnd() * 0.34, bow = (x1 - x0) * 0.35;
    const at = (t: number) => [x0 + (x1 - x0) * t * t + bow * t * (1 - t), h - (h - top - h * 0.17) * t] as const;
    g.strokeStyle = blend([150, 128, 58], [206, 174, 92], rnd(), tone);
    g.lineWidth = w * 0.018;
    g.beginPath();
    g.moveTo(x0, h);
    for (let k = 1; k <= 10; k++) g.lineTo(...at(k / 10));
    g.stroke();
    // Daun kering.
    if (i % 2) {
      const [lx, ly] = at(0.3 + rnd() * 0.35), s = rnd() < 0.5 ? -1 : 1;
      g.fillStyle = blend([146, 132, 62], [196, 172, 96], rnd(), tone);
      g.beginPath();
      g.moveTo(lx, ly);
      g.quadraticCurveTo(lx + s * w * 0.1, ly - h * 0.1, lx + s * w * 0.24, ly - h * 0.02 + rnd() * h * 0.05);
      g.quadraticCurveTo(lx + s * w * 0.1, ly - h * 0.07, lx, ly + h * 0.02);
      g.fill();
    }
    // Bulir dan bulunya.
    const [ex, ey] = at(1), lean = Math.atan2(x1 - x0 - bow, h * 0.75) * 1.4;
    g.save();
    g.translate(ex, ey);
    g.rotate(lean);
    for (let k = 0; k < 9; k++) for (const s of [-1, 1]) {
      const y = -h * 0.017 * k;
      g.strokeStyle = rgb(226 * tone, 196 * tone, 116 * tone, 0.85);
      g.lineWidth = w * 0.006;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(s * w * mix(0.045, 0.075, rnd()), y - h * mix(0.07, 0.11, rnd()));
      g.stroke();
      g.fillStyle = blend([176, 134, 58], [232, 198, 112], rnd(), tone);
      g.beginPath();
      g.ellipse(s * w * 0.019, y, w * 0.019, h * 0.014, s * 0.5, 0, TAU);
      g.fill();
    }
    g.restore();
  }
};

/** Alang-alang tepi air: bilah tinggi hijau berujung kering, dan beberapa ekor kucing (cattail). */
export const reed: Paint = (g, w, h) => {
  const rnd = seeded(67);
  for (let i = 0; i < 26; i++) {
    const x0 = w * mix(0.3, 0.7, rnd()), x1 = w * mix(0.03, 0.97, rnd()), len = h * mix(0.55, 0.98, rnd() ** 0.7), wide = w * mix(0.022, 0.042, rnd()), y1 = h - len, tone = 0.72 + rnd() * 0.45, fill = g.createLinearGradient(0, h, 0, y1);
    fill.addColorStop(0, blend([54, 74, 30], [70, 92, 36], rnd(), tone));
    fill.addColorStop(0.62, blend([88, 116, 46], [112, 134, 58], rnd(), tone));
    fill.addColorStop(1, blend([150, 146, 78], [186, 166, 98], rnd(), tone));
    g.fillStyle = fill;
    const mx = x0 + (x1 - x0) * 0.24, my = h - len * 0.6;
    g.beginPath();
    g.moveTo(x0 - wide / 2, h);
    g.quadraticCurveTo(mx - wide / 2, my, x1, y1);
    g.quadraticCurveTo(mx + wide / 2, my, x0 + wide / 2, h);
    g.fill();
  }
  for (let i = 0; i < 4; i++) {
    const x0 = w * mix(0.38, 0.62, rnd()), x1 = w * mix(0.2, 0.8, (i + 0.5) / 4), y1 = h * mix(0.04, 0.22, rnd());
    g.strokeStyle = rgb(128, 132, 66);
    g.lineWidth = w * 0.014;
    g.beginPath();
    g.moveTo(x0, h);
    g.quadraticCurveTo(x0, h * 0.5, x1, y1);
    g.stroke();
    const fill = g.createLinearGradient(x1 - w * 0.03, 0, x1 + w * 0.03, 0);
    fill.addColorStop(0, rgb(70, 40, 20));
    fill.addColorStop(0.4, rgb(134, 86, 46));
    fill.addColorStop(1, rgb(60, 34, 18));
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x1 - w * 0.028, y1 + h * 0.045, w * 0.056, h * 0.13, w * 0.028);
    g.fill();
  }
};

/** Daun teratai dari atas, dengan belahannya. */
export const pad: Paint = (g, w) => {
  const R = w / 2, rnd = seeded(23), cut = 0.2;
  g.translate(R, R);
  const edge = (a: number) => R * (0.965 + 0.022 * Math.sin(a * 5 + 1) + 0.012 * Math.sin(a * 11));
  g.beginPath();
  g.moveTo(0, R * 0.06);
  for (let i = 0; i <= 90; i++) {
    const a = Math.PI / 2 + cut + (TAU - 2 * cut) * (i / 90);
    g.lineTo(Math.cos(a) * edge(a), Math.sin(a) * edge(a));
  }
  g.closePath();
  const fill = g.createRadialGradient(0, 0, R * 0.05, 0, 0, R);
  fill.addColorStop(0, rgb(150, 172, 92));
  fill.addColorStop(0.3, rgb(92, 130, 56));
  fill.addColorStop(0.85, rgb(66, 108, 48));
  fill.addColorStop(1, rgb(104, 86, 46));
  g.fillStyle = fill;
  g.fill();
  g.save();
  g.clip();
  for (let i = 0; i < 260; i++) {
    const a = rnd() * TAU, d = R * Math.sqrt(rnd());
    g.fillStyle = rnd() < 0.5 ? 'rgba(180,196,110,.09)' : 'rgba(20,40,16,.1)';
    g.beginPath();
    g.ellipse(Math.cos(a) * d, Math.sin(a) * d, R * 0.09 * rnd(), R * 0.05 * rnd(), a, 0, TAU);
    g.fill();
  }
  for (let i = 0; i < 17; i++) {
    const a = Math.PI / 2 + cut + (TAU - 2 * cut) * ((i + 0.5) / 17);
    g.strokeStyle = 'rgba(168,190,108,.55)';
    g.lineWidth = R * 0.016;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62);
    for (const s of [-0.09, 0.09]) (g.moveTo(Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62), g.lineTo(Math.cos(a + s) * R, Math.sin(a + s) * R));
    g.stroke();
  }
  g.restore();
};

/** Penampang batang yang digergaji: lingkar tahun, retak, dan kulitnya. */
export const rings: Paint = (g, w) => {
  const R = w / 2, rnd = seeded(8);
  g.translate(R, R);
  const loop = (r: number) => {
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * TAU, d = r * (1 + 0.02 * Math.sin(a * 3 + 1) + 0.012 * Math.sin(a * 7));
      g.lineTo(Math.cos(a) * d + (R - r) * 0.07, Math.sin(a) * d);
    }
    g.closePath();
  };
  loop(R * 0.97);
  g.fillStyle = rgb(66, 48, 34);
  g.fill();
  loop(R * 0.89);
  const fill = g.createRadialGradient(0, 0, 0, 0, 0, R * 0.9);
  fill.addColorStop(0, rgb(150, 104, 62));
  fill.addColorStop(0.5, rgb(190, 146, 92));
  fill.addColorStop(1, rgb(212, 176, 122));
  g.fillStyle = fill;
  g.fill();
  for (let r = R * 0.05; r < R * 0.88; r += R * mix(0.028, 0.06, rnd())) {
    loop(r);
    g.strokeStyle = rgb(112, 74, 40, 0.3 + rnd() * 0.35);
    g.lineWidth = R * mix(0.008, 0.02, rnd());
    g.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const a = rnd() * TAU;
    g.strokeStyle = rgb(60, 38, 22, 0.75);
    g.lineWidth = R * mix(0.008, 0.022, rnd());
    g.beginPath();
    g.moveTo(Math.cos(a) * R * 0.04, Math.sin(a) * R * 0.04);
    g.lineTo(Math.cos(a + 0.05) * R * mix(0.3, 0.88, rnd()), Math.sin(a + 0.05) * R * mix(0.3, 0.88, rnd()));
    g.stroke();
  }
};

/** Duri kaktus dari samping, menonjol ke kanan. Setinggi satu meter. */
export const spines: Paint = (g, w, h) => {
  const rnd = seeded(99), n = 38;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) {
    const y = ((i + 0.5) / n) * h, a = mix(-1.2, 1.2, (k + rnd()) / 9), len = w * mix(0.55, 1, rnd());
    g.strokeStyle = blend([150, 128, 96], [240, 226, 196], rnd());
    g.lineWidth = Math.max(1.2, w * 0.05);
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(Math.cos(a) * len, y + Math.sin(a) * len * 0.8);
    g.stroke();
  }
};

/** Kulit saguaro, empat rusuk selebar gambar dan setinggi satu meter: warna dan tinggi permukaan (untuk reliefnya). */
export function saguaro(g: G, d: G, S: number) {
  const rnd = seeded(1234), W = S / 4;
  for (let r = 0; r < 4; r++) {
    // Puncak rusuk di pinggir tiap jalur, lekuknya di tengah.
    const c = g.createLinearGradient(r * W, 0, (r + 1) * W, 0), e = d.createLinearGradient(r * W, 0, (r + 1) * W, 0);
    for (const [t, tone, up] of [[0, [146, 158, 112], 0.9], [0.14, [120, 138, 88], 0.8], [0.36, [96, 116, 72], 0.5], [0.5, [72, 90, 56], 0.36], [0.64, [96, 116, 72], 0.5], [0.86, [120, 138, 88], 0.8], [1, [146, 158, 112], 0.9]] as const) {
      c.addColorStop(t, blend(tone, tone, 0));
      e.addColorStop(t, rgb(up * 255, up * 255, up * 255));
    }
    g.fillStyle = c;
    g.fillRect(r * W, 0, W + 1, S);
    d.fillStyle = e;
    d.fillRect(r * W, 0, W + 1, S);
  }
  // Belang dan parut.
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * S, y = rnd() * S, r = mix(4, 34, rnd() ** 2);
    g.fillStyle = rnd() < 0.5 ? 'rgba(164,176,112,.07)' : 'rgba(34,48,24,.08)';
    for (const oy of [-S, 0, S]) {
      g.beginPath();
      g.ellipse(x, y + oy, r * 0.6, r, 0, 0, TAU);
      g.fill();
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = rnd() * S, y = rnd() * S, r = mix(3, 12, rnd());
    g.fillStyle = 'rgba(134,112,78,.55)';
    g.beginPath();
    g.ellipse(x, y, r, r * mix(0.7, 2.4, rnd()), rnd() * 3, 0, TAU);
    g.fill();
  }
  // Areola dan durinya, tiap 2,6 cm di puncak rusuk.
  const n = 38, gap = S / n;
  for (let r = 0; r <= 4; r++) for (let i = -1; i <= n; i++) {
    const x = r * W, y = (i + (r % 2) * 0.5) * gap + (seeded(i * 7 + (r % 4) * 311 + 5)() - 0.5) * 3, own = seeded(((i + n) % n) * 97 + (r % 4) * 13 + 3);
    g.fillStyle = 'rgba(196,178,140,.95)';
    g.beginPath();
    g.ellipse(x, y, S * 0.0065, S * 0.005, 0, 0, TAU);
    g.fill();
    d.fillStyle = 'rgba(255,255,255,.9)';
    d.beginPath();
    d.ellipse(x, y, S * 0.009, S * 0.007, 0, 0, TAU);
    d.fill();
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * TAU + own() * 0.4, len = S * mix(0.014, 0.034, own());
      g.strokeStyle = blend([146, 124, 92], [244, 232, 204], own());
      g.lineWidth = S * 0.0021;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len * 0.8);
      g.stroke();
    }
  }
}
