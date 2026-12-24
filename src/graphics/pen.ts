/**
 * Pena grafis film: kapsul dan kartu kaca gelap kecil, huruf kalimat, gaya widget Apple (disetujui pemilik project).
 * Semua grafis 2D digambar lewat ini supaya satu gaya. Aturan bentuknya: .claude/skills/rigmo-overlay-ui.
 */
import { FILM_FONT, fontsReady } from './font';

export const SANS = FILM_FONT;
export const MONO = 'ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace';
export const TEXT = 'rgba(255,255,255,0.96)';
export const MUTED = 'rgba(235,235,245,0.62)';
export const ACCENTS = { merah: '#ff453a', hijau: '#30d158', oranye: '#ff9f0a', biru: '#0a84ff', cyan: '#64d2ff', ungu: '#bf5af2', kuning: '#ffd60a' };

export interface TextStyle {
  size: number;
  weight?: number;
  color?: string;
  align?: CanvasTextAlign;
  base?: CanvasTextBaseline;
  mono?: boolean;
}

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const ease = (v: number) => 1 - (1 - clamp01(v)) ** 3;
/** 0 di luar rentang, naik lalu turun di tepinya. */
export const fadeIn = (t: number, dur: number, fade = 0.35) => Math.min(clamp01(t / fade), clamp01((dur - t) / fade));

const stills = new Map<string, HTMLCanvasElement>();
void fontsReady.then(() => stills.clear());

export class Pen {
  /** Satu satuan desain. Sama di layar tegak, lebar, dan sinema. */
  readonly s: number;
  constructor(readonly g: CanvasRenderingContext2D, readonly w: number, readonly h: number) {
    this.s = Math.min(w, h) / 540;
  }

  private font({ size, weight = 500, mono }: TextStyle) {
    this.g.font = `${weight} ${Math.round(size * this.s)}px ${mono ? MONO : SANS}`;
  }
  width(text: string, style: TextStyle) {
    this.font(style);
    return this.g.measureText(text).width;
  }
  text(text: string, x: number, y: number, style: TextStyle) {
    this.font(style);
    this.g.fillStyle = style.color ?? TEXT;
    this.g.textAlign = style.align ?? 'left';
    this.g.textBaseline = style.base ?? 'middle';
    this.g.fillText(text, x, y);
  }
  rect(x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) {
    this.g.fillStyle = fill;
    this.g.beginPath();
    this.g.roundRect(x, y, w, h, r);
    this.g.fill();
  }
  dot(x: number, y: number, r: number, fill: string) {
    this.g.fillStyle = fill;
    this.g.beginPath();
    this.g.arc(x, y, r, 0, Math.PI * 2);
    this.g.fill();
  }
  line(points: Array<[number, number]>, color: string, width: number) {
    const { g } = this;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  }
  /**
   * Gambar diam yang ikut bergeser halus. Isinya digambar sekali di kanvas sendiri mulai dari (0, 0), lalu ditempel di
   * pecahan piksel. Huruf yang digambar langsung melompat per piksel saat grafisnya mengikuti kamera.
   */
  still(key: string, x: number, y: number, w: number, h: number, paint: (pen: Pen) => void) {
    const { g, s } = this;
    if (typeof document === 'undefined') {
      g.save();
      g.translate(x, y);
      paint(this);
      g.restore();
      return;
    }
    const id = `${key}|${s}|${w.toFixed(2)}`;
    let sheet = stills.get(id);
    if (!sheet) {
      sheet = document.createElement('canvas');
      sheet.width = Math.ceil(w * 2);
      sheet.height = Math.ceil(h * 2);
      const own = sheet.getContext('2d')!, pen = new Pen(own, this.w, this.h);
      own.scale(2, 2);
      paint(pen);
      if (stills.size >= 48) stills.delete(stills.keys().next().value!);
      stills.set(id, sheet);
    }
    g.imageSmoothingQuality = 'high';
    g.drawImage(sheet, x, y, sheet.width / 2, sheet.height / 2);
  }
  /** Kaca gelap tipis dengan garis rambut. */
  glass(x: number, y: number, w: number, h: number, r: number, fill = 'rgba(28,28,30,0.62)') {
    const { g, s } = this;
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.28)';
    g.shadowBlur = 14 * s;
    g.shadowOffsetY = 2 * s;
    this.rect(x, y, w, h, r, fill);
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.13)';
    g.lineWidth = Math.max(0.6, 0.8 * s);
    g.beginPath();
    g.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r);
    g.stroke();
  }
  /** Kapsul teks di tengah (x, y). */
  pill(text: string, x: number, y: number, { size = 12, color = TEXT, dot }: { size?: number; color?: string; dot?: string } = {}) {
    const { s } = this, style: TextStyle = { size, weight: 600, color }, lead = dot ? 13 * s : 0;
    const tw = this.width(text, style), h = size * 2 * s, w = tw + lead + size * 1.8 * s;
    this.glass(x - w / 2, y - h / 2, w, h, h / 2);
    if (dot) this.dot(x - w / 2 + size * 0.9 * s + 3 * s, y, 3.2 * s, dot);
    this.text(text, x - w / 2 + size * 0.9 * s + lead, y + 0.5, style);
  }
  /** Kartu judul di tengah (x, y): judul, lalu keterangan redup. */
  card(title: string, sub: string, x: number, y: number, size = 19) {
    const { s } = this, a: TextStyle = { size, weight: 600, align: 'center', base: 'top' }, b: TextStyle = { size: Math.max(10.5, size * 0.58), weight: 400, color: MUTED, align: 'center', base: 'top' };
    const w = Math.max(this.width(title, a), sub ? this.width(sub, b) : 0) + size * 2 * s;
    const h = (sub ? size + b.size + 27 : size + 22) * s, top = y - h / 2;
    this.glass(x - w / 2, top, w, h, 16 * s);
    this.text(title, x, top + 11 * s, a);
    if (sub) this.text(sub, x, top + (16 + size) * s, b);
  }
}
