/** Fitur wajah digambar dalam tampak depan, dengan jari-jari kepala 100 satuan. */
import * as THREE from 'three';
import type { FaceExtra, FaceParams } from './face';
import { clamp, lerp } from './mathx';
import { shapeHead } from './headShape';

const INK = '#392638';
const RES = 512;
const TAU = 2 * Math.PI;

/** Ciri wajah per karakter. Semua opsional, digambar di kanvas yang sama dengan ekspresi. */
export interface FaceStyle {
  mustache?: string;
  /** kumis model setang (ujung melengkung naik) */
  handlebar?: boolean;
  beard?: string;
  /** janggut rahang: dari cambang sampai dagu, sekitar mulutnya bersih. Dari jauh tetap terbaca janggut, bukan mulut terbuka */
  jaw?: string;
  stubble?: string;
  brow?: string;
  lashes?: boolean;
  lips?: string;
  freckles?: boolean;
  scar?: boolean;
}

/** Sudut bibir dan titik kendali bibir atas, dalam satuan tampak depan kepala. */
export function smileCorner(lift: number) {
  return { x: -11 - 16 * lift, y: 32 - 10 * lift, cx: -7 - 8 * lift, cy: 33 + 3 * lift };
}

export class FaceView {
  readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshToonMaterial>;
  private g: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private drawnVersion = -1;
  style: FaceStyle = {};
  private cornerLift?: number;

  /** Tarik satu sudut dari bibir tertutup. Tanpa nilai, ekspresi rig tetap mengatur mulut. */
  setCornerSmile(amount?: number) {
    const lift = amount === undefined ? undefined : clamp(amount, 0, 1);
    if (this.cornerLift === lift) return;
    this.cornerLift = lift;
    this.invalidate();
  }

  constructor(headR: number, gradientMap: THREE.Texture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = RES;
    this.g = canvas.getContext('2d')!;
    this.g.setTransform(RES / 200, 0, 0, RES / 200, RES / 2, RES / 2);
    this.tex = new THREE.CanvasTexture(canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;

    // Proyeksi dari depan menjaga bentuk lingkaran di pipi dan mengikuti lengkung kepala saat menoleh.
    const radius = headR * 1.003;
    const geo = new THREE.SphereGeometry(radius, 48, 48, 0, Math.PI);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, 0.5 + pos.getX(i) / (2 * radius), 0.5 + pos.getY(i) / (2 * radius));
    }
    shapeHead(geo);
    const material = new THREE.MeshToonMaterial({ map: this.tex, gradientMap, transparent: true, depthWrite: false });
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.renderOrder = 2;
  }

  invalidate() { this.drawnVersion = -1; }

  draw(p: FaceParams & Partial<FaceExtra>, version: number) {
    if (version === this.drawnVersion) return;
    this.drawnVersion = version;
    const g = this.g;
    g.clearRect(-100, -100, 200, 200);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.save();
    g.translate(0, 6);
    this.beard();
    this.eye(p, -1, p.lidR, p.browYR, p.browTiltR);
    this.eye(p, 1, p.lidL, p.browYL, p.browTiltL);
    this.mouth(p);
    this.extras(p);
    this.cartoon(p);
    g.restore();
    this.tex.needsUpdate = true;
  }

  private eye(p: FaceParams & Partial<FaceExtra>, side: number, lidAmount: number, browY: number, browTilt: number) {
    const g = this.g;
    const ring = clamp(p.eyeRing, 0, 1);
    const happy = clamp(p.happy, 0, 1);
    const lid = clamp(lidAmount, 0, 1);
    const open = clamp(p.eyeOpen, 0, 1);
    const rx = lerp(8.6, 18.2, ring) * p.eyeSize;
    // Jaga sedikit ruang di pangkal hidung, bahkan saat kedua mata membulat penuh.
    const x = side * Math.max(24, rx + 4);
    const y = -3;

    // Alis berupa bidang tinta: pangkal tebal, punggung melengkung, ekor menipis.
    g.save();
    g.translate(x, y - 21 - 6 * ring - 8 * browY);
    g.scale(side, 1);
    g.rotate(browTilt * 0.53);
    g.scale(0.9, 0.95);
    const arch = 1.8 + p.browCurve * 5.5;
    g.fillStyle = this.style.brow ?? INK;
    g.beginPath();
    g.moveTo(-17, 1);
    g.quadraticCurveTo(-17.8, -1, -15.8, -3.5);
    g.bezierCurveTo(-7, -arch - 4.5, 5, -arch - 4.5, 14, -3);
    g.quadraticCurveTo(19, 0, 16.4, 1.8);
    g.bezierCurveTo(7, -0.7 * arch, -4, -0.55 * arch, -15.6, 2.2);
    g.quadraticCurveTo(-16.8, 2.6, -17, 1);
    g.fill();
    g.restore();

    g.save();
    const gazeX = p.lookX * 3.4 * (1 - ring);
    const gazeY = -p.lookY * 3.4 * (1 - ring);
    g.translate(x + gazeX * (1 - lid), y + gazeY * (1 - lid));
    // Lengkung kedip melebar menjadi lengkung senyum.
    const arc = Math.max(1 - open, happy);
    const ry = Math.max(0.3, lerp(11.8, 19, ring) * p.eyeSize * (1 - arc));
    const cut = -ry + lid * ry * 0.9, slant = (p.slant ?? 0) * side * 0.42, under = clamp(p.under ?? 0, 0, 1), low = ry - under * ry * 0.95;
    g.save();
    g.globalAlpha = 1 - arc;
    g.beginPath();
    if (slant || under) {
      // Kelopak atas boleh miring, kelopak bawah boleh naik.
      g.moveTo(-35, cut - 35 * slant);
      g.lineTo(35, cut + 35 * slant);
      g.lineTo(35, low + 4.5 * under);
      g.quadraticCurveTo(0, low - 5 * under, -35, low + 4.5 * under);
      g.closePath();
    } else g.rect(-35, cut - 0.1, 70, 75);
    g.clip();
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(gazeX * lid, gazeY * lid, rx, ry, 0, 0, TAU);
    g.fill();
    if (ring < 0.01 && p.spark) this.sparkle(gazeX * lid + rx * 0.16, Math.max(cut + 4.4, gazeY * lid - ry * 0.18), rx * 0.62, Math.min(0.84, p.spark));
    if (ring > 0.01) {
      // Bidang putih tumbuh dari pusat ketika oval biasa membuka menjadi mata bulat.
      const innerX = (rx - 3.2) * ring;
      const innerY = Math.max(0.1, ry - 3.2 * (1 - arc)) * ring;
      g.beginPath();
      g.ellipse(0, 0, innerX, innerY, 0, 0, TAU);
      g.fillStyle = '#fff5e8';
      g.fill();
      g.save();
      g.clip();
      const pupil = 4.6 * p.pupil;
      const dizzy = p.dizzy ?? 0;
      if (dizzy > 0.5) this.spiral(innerX, innerY, side, p.phase ?? 0);
      else {
        g.fillStyle = INK;
        g.beginPath();
        g.ellipse(p.lookX * innerX * 0.52, -p.lookY * innerY * 0.64, pupil, pupil * (1 - arc) + 0.05, 0, 0, TAU);
        g.fill();
        if (p.spark) this.sparkle(p.lookX * innerX * 0.52, -p.lookY * innerY * 0.64, pupil, p.spark);
      }
      g.restore();
    }
    g.restore();

    if (this.style.lashes && arc < 0.99) {
      // Dua bulu mata pendek di sudut luar atas.
      g.globalAlpha = 1 - arc;
      g.strokeStyle = INK;
      g.lineWidth = 2.2;
      g.beginPath();
      for (const a of [0.42, 0.78]) {
        const ex = side * rx * Math.cos(a), ey = Math.max(cut, -ry * Math.sin(a));
        g.moveTo(ex, ey);
        g.lineTo(ex + side * 4.2 * Math.cos(a * 0.7), ey - 4.2 * Math.sin(a * 0.9 + 0.35));
      }
      g.stroke();
      g.globalAlpha = 1;
    }

    if (lid > 0.01) {
      // Kelopak memanjang ke samping dan sedikit melengkung di atas oval.
      const span = rx * Math.sqrt(Math.max(0, 1 - (cut / ry) ** 2)) + 5 * lid;
      g.globalAlpha = Math.min(1, 4 * lid) * (1 - arc);
      g.strokeStyle = INK;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(-span, cut + 0.8 - span * slant);
      g.quadraticCurveTo(0, cut - 2, span, cut + 0.6 + span * slant);
      g.stroke();
    }
    if (under > 0.12) {
      const span = rx + 2.5;
      g.globalAlpha = Math.min(1, under * 2.2) * (1 - arc);
      g.strokeStyle = INK;
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(-span, low + 2.2);
      g.quadraticCurveTo(0, low - 3.2, span, low + 2.2);
      g.stroke();
    }
    if (arc > 0.01) {
      g.globalAlpha = arc;
      g.strokeStyle = INK;
      g.lineWidth = 3.8;
      const span = lerp(rx, 12.5, happy);
      g.beginPath();
      g.moveTo(-span, 2.6 * happy);
      g.bezierCurveTo(-span * 0.35, -1.2 - 11 * happy, span * 0.43, -1.2 - 11.5 * happy, span, 2.6 * happy);
      g.stroke();
    }
    g.restore();
  }

  private mouth(p: FaceParams & Partial<FaceExtra>) {
    const g = this.g;
    if ((p.grit ?? 0) > 0.35) return this.gritted(p);
    if ((p.wave ?? 0) > 0.35 && p.mouthOpen < 0.22) return this.quiver(p);
    if (p.phase !== undefined && p.mouthCurve < -0.25 && p.mouthOpen > 0.35 && p.mouthRound < 0.5) {
      // Terbuka sambil melengkung ke bawah: membentak, meraung.
      g.save();
      g.translate(0, 76);
      g.scale(1, -1);
      this.mouth({ ...p, phase: undefined, mouthCurve: -p.mouthCurve, mouthSkew: -p.mouthSkew, tongue: 0 });
      g.restore();
      return;
    }
    if (this.cornerLift !== undefined) {
      // Sudut seberang tetap diam. Bukaan kecil mengikuti lengkung bibir atas.
      const u = this.cornerLift, { x, y, cx, cy } = smileCorner(u);
      const lip = new Path2D();
      lip.moveTo(x, y);
      lip.bezierCurveTo(cx, cy, 6, 33, 12, 32);
      lip.bezierCurveTo(6, 33, -7 - 13*u, 33 + 17*u, x, y);
      g.save();
      g.fillStyle = g.strokeStyle = INK;
      g.lineWidth = 2.8;
      g.fill(lip);
      g.stroke(lip);
      if (u > 0) {
        g.clip(lip);
        g.fillStyle = '#fff4d9';
        g.beginPath();
        g.moveTo(x + 2, y);
        g.quadraticCurveTo(x + 8*u, y + 16*u, x + 16*u, y + 12*u);
        g.lineTo(x + 16*u, y);
        g.fill();
      }
      g.restore();
      return;
    }
    const w = 3.5 + 27 * clamp(p.mouthW, 0, 1.25);
    const open = clamp(p.mouthOpen, 0, 1.25);
    const round = clamp(p.mouthRound, 0, 1);
    const smile = p.mouthCurve;
    const corner = -5 * smile;
    const arch = 6.5 * smile;
    const top = arch - open * lerp(2.5, 15, round);
    const bottom = arch + open * lerp(28, 16, round);
    const tangent = w * lerp(0.55, 1, round);
    g.save();
    g.translate(-1.5 * p.mouthSkew, 31);
    g.rotate(-p.mouthSkew * 0.42);
    g.scale(0.92, 0.84);

    const opening = new Path2D();
    opening.moveTo(-w, corner);
    opening.bezierCurveTo(-tangent, top, tangent, top, w, corner);
    opening.bezierCurveTo(tangent * (0.65 + 0.35 * round), bottom, -tangent * (0.65 + 0.35 * round), bottom, -w, corner);
    opening.closePath();
    g.fillStyle = INK;
    g.strokeStyle = INK;
    g.lineWidth = 2.5;
    g.fill(opening);
    g.save();
    g.clip(opening);

    if (p.teeth > 0.01) {
      const edge = lerp(top, bottom, lerp(0.52, 0.28, round));
      g.globalAlpha = clamp(p.teeth * 1.55, 0, 1);
      g.fillStyle = '#fff2dd';
      g.beginPath();
      g.moveTo(-w * 0.9, top - 32);
      g.lineTo(w * 0.9, top - 32);
      g.lineTo(w * 0.86, corner);
      g.bezierCurveTo(w * 0.54, edge, -w * 0.52, edge, -w * 0.86, corner);
      g.closePath();
      g.fill();
      // Tiga garis pendek memisahkan gigi saat menyeringai lebar.
      const dividers = clamp(smile * open * 2 - 0.35, 0, 1) * p.teeth;
      if (dividers > 0.01) {
        g.globalAlpha = dividers;
        g.lineWidth = 1.8;
        g.beginPath();
        for (const pos of [-0.45, 0, 0.45]) {
          g.moveTo(w * pos, corner - 2);
          g.lineTo(w * pos * 0.92, edge + 1);
        }
        g.stroke();
      }
    }
    if (p.tongue > 0.01) {
      g.globalAlpha = clamp(p.tongue, 0, 1);
      g.fillStyle = '#c27983';
      g.beginPath();
      g.ellipse(0, corner * 0.25 + bottom * 0.75 - 2, w * 0.41, Math.max(0.2, open * 2.2), -0.06, 0, TAU);
      g.fill();
    }
    g.restore();
    // Goresan akhir menjaga garis tinta di atas gigi saat bibir bergerak.
    g.strokeStyle = this.style.lips ?? INK;
    g.lineWidth = this.style.lips ? 3.6 : 2.5;
    g.stroke(opening);
    g.restore();
  }

  /** Janggut digambar sebelum mulut agar mulut tetap terlihat saat bicara. */
  private beard() {
    const g = this.g, s = this.style;
    if (s.beard) {
      g.fillStyle = s.beard;
      g.beginPath();
      g.moveTo(-58, 12);
      g.bezierCurveTo(-52, 46, -30, 78, 0, 80);
      g.bezierCurveTo(30, 78, 52, 46, 58, 12);
      g.bezierCurveTo(44, 26, 22, 20, 0, 22);
      g.bezierCurveTo(-22, 20, -44, 26, -58, 12);
      g.fill();
      // Lubang di sekitar mulut: kulit terlihat sehingga gerak bibir tetap terbaca.
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.beginPath();
      g.ellipse(0, 36, 21, 13, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    if (s.jaw) {
      g.fillStyle = s.jaw;
      g.beginPath();
      g.moveTo(-95, -14);
      g.bezierCurveTo(-92, 46, -54, 92, 0, 93);
      g.bezierCurveTo(54, 92, 92, 46, 95, -14);
      g.bezierCurveTo(86, -6, 80, 12, 68, 28);
      g.bezierCurveTo(54, 45, 32, 46, 16, 50);
      g.bezierCurveTo(6, 53, -6, 53, -16, 50);
      g.bezierCurveTo(-32, 46, -54, 45, -68, 28);
      g.bezierCurveTo(-80, 12, -86, -6, -95, -14);
      g.fill();
    }
    if (s.stubble) {
      // Titik-titik tetap (tanpa acak per frame) di rahang dan dagu.
      g.fillStyle = s.stubble;
      for (let i = 0; i < 90; i++) {
        const a = 0.35 + 2.45 * ((i * 0.618) % 1), r = 50 + 22 * ((i * 0.381) % 1);
        const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.92 + 4;
        if (y < 22 || Math.abs(x) < 20 && y < 44) continue;
        g.beginPath();
        g.arc(x, y, 1.3, 0, TAU);
        g.fill();
      }
    }
  }

  private extras(p: FaceParams) {
    const g = this.g, s = this.style;
    if (s.mustache) {
      // Kumis ikut terangkat sedikit saat bibir atas membuka.
      const lift = 1.5 * clamp(p.mouthOpen, 0, 1) + 1.5 * p.mouthCurve;
      g.save();
      g.translate(0, 20 - lift);
      g.fillStyle = s.mustache;
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        g.beginPath();
        g.moveTo(0, -2);
        g.bezierCurveTo(8, -7, 18, -6, 24, 0);
        if (s.handlebar) {
          g.bezierCurveTo(28, -2, 31, -7, 32, -11);
          g.bezierCurveTo(34, -4, 30, 4, 23, 5);
        } else g.bezierCurveTo(27, 4, 24, 8, 19, 7);
        g.bezierCurveTo(12, 6, 5, 4, 0, 3);
        g.closePath();
        g.fill();
        g.restore();
      }
      g.restore();
    }
    if (s.freckles) {
      g.fillStyle = 'rgba(150, 82, 60, 0.55)';
      for (const side of [-1, 1]) for (const [x, y] of [[31, 9], [38, 12], [34, 16], [42, 7], [27, 14]]) {
        g.beginPath();
        g.arc(side * x, y, 1.5, 0, TAU);
        g.fill();
      }
    }
    if (s.scar) {
      g.strokeStyle = 'rgba(160, 70, 70, 0.8)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(31, -34);
      g.lineTo(39, -6);
      for (const t of [0.3, 0.6]) {
        const x = 31 + 8 * t, y = -34 + 28 * t;
        g.moveTo(x - 4, y + 1);
        g.lineTo(x + 4, y - 1);
      }
      g.stroke();
    }
  }

  /** Gigi terkatup: bidang gigi melengkung dengan garis di antaranya. */
  private gritted(p: FaceParams & Partial<FaceExtra>) {
    const g = this.g, w = 4 + 25 * clamp(p.mouthW, 0, 1.25), h = 4.5 + 13 * clamp(p.mouthOpen, 0, 1.2), bend = -7 * p.mouthCurve;
    g.save();
    g.translate(-1.5 * p.mouthSkew, 31);
    g.rotate(-p.mouthSkew * 0.42);
    const edge = (x: number) => bend * (x / w) ** 2;
    const lip = new Path2D(), N = 14, r = Math.min(h * 0.5, 5);
    for (let i = 0; i <= N; i++) { const x = -w + r * 0.6 + ((2 * w - r * 1.2) * i) / N; lip[i ? 'lineTo' : 'moveTo'](x, edge(x) - h / 2); }
    lip.quadraticCurveTo(w + r * 0.5, edge(w) - h / 2, w + r * 0.4, edge(w));
    lip.quadraticCurveTo(w + r * 0.5, edge(w) + h / 2, w - r * 0.6, edge(w) + h / 2);
    for (let i = N; i >= 0; i--) { const x = -w + r * 0.6 + ((2 * w - r * 1.2) * i) / N; lip.lineTo(x, edge(x) + h / 2); }
    lip.quadraticCurveTo(-w - r * 0.5, edge(w) + h / 2, -w - r * 0.4, edge(w));
    lip.quadraticCurveTo(-w - r * 0.5, edge(w) - h / 2, -w + r * 0.6, edge(w) - h / 2);
    lip.closePath();
    g.fillStyle = '#fff5e6';
    g.fill(lip);
    g.save();
    g.clip(lip);
    g.strokeStyle = INK;
    g.lineWidth = 1.9;
    g.beginPath();
    const teeth = Math.max(2, Math.round(w / 5.2));
    for (let i = 1; i < teeth; i++) { const x = -w + (2 * w * i) / teeth; g.moveTo(x, edge(x) - h); g.lineTo(x, edge(x) + h); }
    for (let i = 0; i <= N; i++) { const x = -w - 2 + ((2 * w + 4) * i) / N; g[i ? 'lineTo' : 'moveTo'](x, edge(x)); }
    g.stroke();
    g.restore();
    g.strokeStyle = this.style.lips ?? INK;
    g.lineWidth = 3;
    g.stroke(lip);
    g.restore();
  }

  /** Bibir tertutup yang bergetar. */
  private quiver(p: FaceParams & Partial<FaceExtra>) {
    const g = this.g, w = 5 + 24 * clamp(p.mouthW, 0, 1.25), a = 2.7 * (p.wave ?? 0), phase = p.phase ?? 0, N = 26;
    g.save();
    g.translate(-1.5 * p.mouthSkew, 31);
    g.rotate(-p.mouthSkew * 0.42);
    g.strokeStyle = this.style.lips ?? INK;
    g.lineWidth = 3.6;
    g.beginPath();
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * 2 - 1, y = -6.5 * p.mouthCurve * u * u + a * Math.sin(u * 8.5 + phase * 1.7) * (1 - 0.35 * u * u);
      g[i ? 'lineTo' : 'moveTo'](u * w, y);
    }
    g.stroke();
    g.restore();
  }

  private spiral(rx: number, ry: number, side: number, phase: number) {
    const g = this.g;
    g.strokeStyle = INK;
    g.lineWidth = 2.6;
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const u = i / 40, a = u * TAU * 2.1 + side * phase * 0.55, r = 0.08 + 0.8 * u;
      g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rx * r * side, Math.sin(a) * ry * r);
    }
    g.stroke();
  }

  /** Kilau di pupil. Penuh = bintang kecil. */
  private sparkle(x: number, y: number, r: number, amount: number) {
    const g = this.g, s = r * (0.34 + 0.26 * amount);
    g.fillStyle = '#ffffff';
    g.beginPath();
    if (amount > 0.85) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU, k = i % 2 ? s * 0.42 : s * 1.35;
        g[i ? 'lineTo' : 'moveTo'](x + r * 0.22 + Math.cos(a) * k, y - r * 0.24 + Math.sin(a) * k);
      }
    } else g.arc(x + r * 0.32, y - r * 0.34, s * 0.8, 0, TAU);
    g.fill();
    g.beginPath();
    g.arc(x - r * 0.36, y + r * 0.4, s * 0.36, 0, TAU);
    g.fill();
  }

  /** Tetes berujung lancip dengan garis tinta. */
  private drop(x: number, y: number, r: number, long: number, fill = '#a9dcf5') {
    const g = this.g;
    g.beginPath();
    g.moveTo(x, y - r - long);
    g.bezierCurveTo(x + r * 0.45, y - r * 0.6 - long * 0.4, x + r, y - r * 0.3, x + r, y + r * 0.2);
    g.arc(x, y + r * 0.2, r, 0, Math.PI);
    g.bezierCurveTo(x - r, y - r * 0.3, x - r * 0.45, y - r * 0.6 - long * 0.4, x, y - r - long);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 1.7;
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.ellipse(x - r * 0.34, y + r * 0.05, r * 0.2, r * 0.36, 0.3, 0, TAU);
    g.fill();
  }

  /** Lidah menjulur, liur, air mata, keringat, pipi. */
  private cartoon(p: FaceParams & Partial<FaceExtra>) {
    const g = this.g, { blush = 0, puff = 0, lick = 0, lickX = 0, drool = 0, tear = 0, sweat = 0, phase = 0 } = p;
    const w = 3.5 + 25 * clamp(p.mouthW, 0, 1.25), low = 31 + 0.84 * (6.5 * p.mouthCurve + clamp(p.mouthOpen, 0, 1.25) * 15) - 3;
    if (blush > 0.02) {
      g.fillStyle = `rgba(236, 104, 96, ${0.36 * Math.min(1.3, blush)})`;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(s * 45, 17, 13, 8, 0, 0, TAU);
        g.fill();
      }
    }
    if (puff > 0.05) {
      g.strokeStyle = INK;
      g.lineWidth = 2.6;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(s * (w + 13), 31, 9 + 7 * puff, 10 + 7 * puff, 0, s > 0 ? -0.95 : Math.PI - 0.95, s > 0 ? 0.95 : Math.PI + 0.95);
        g.stroke();
      }
    }
    if (lick > 0.03) {
      const x = lickX * 26 + 1.5 * p.mouthSkew, len = 13 * lick, half = 6.6, up = lickX ? Math.min(1, Math.abs(lickX)) : 0;
      g.save();
      g.translate(x * 0.35, low);
      g.rotate(-lickX * 1.25);
      g.beginPath();
      g.moveTo(-half, -3);
      g.bezierCurveTo(-half - 1, len * 0.6, -half * 0.7, len, 0, len);
      g.bezierCurveTo(half * 0.7, len, half + 1, len * 0.6, half, -3);
      g.closePath();
      g.fillStyle = '#e77f8c';
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 2.4;
      g.stroke();
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, -1);
      g.lineTo(0, len * (0.5 - 0.1 * up));
      g.stroke();
      g.restore();
    }
    if (drool > 0.05) {
      const long = 5 + 15 * drool * (0.75 + 0.25 * Math.sin(phase * 0.5));
      this.drop(w * 0.66, low + long * 0.8, 3.6 + 1.2 * drool, long);
    }
    if (tear > 0.05) for (const s of [-1, 1]) {
      const run = (phase * 0.11 + (s > 0 ? 0.45 : 0)) % 1;
      this.drop(s * 38, 6 + 5 * tear, 3 + 3.4 * Math.min(1, tear), 4 + 3 * tear);
      if (tear > 0.7) this.drop(s * (39 + 3 * run), 16 + 34 * run, 3.4, 5);
    }
    if (sweat > 0.05) {
      const slip = (phase * 0.06) % 1;
      this.drop(53 - 2 * slip, -34 + 20 * slip, 4.2 * Math.min(1, 0.5 + sweat * 0.5), 6);
      if (sweat > 0.75) this.drop(-50, -20 + 18 * ((slip + 0.5) % 1), 3.4, 5);
    }
  }

  dispose() {
    this.tex.dispose();
    this.mesh.material.dispose();
    this.mesh.geometry.dispose();
  }
}
