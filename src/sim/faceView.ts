/** Fitur wajah digambar dalam tampak depan, dengan jari-jari kepala 100 satuan. */
import * as THREE from 'three';
import type { FaceParams } from './face';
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

  draw(p: FaceParams, version: number) {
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
    g.restore();
    this.tex.needsUpdate = true;
  }

  private eye(p: FaceParams, side: number, lidAmount: number, browY: number, browTilt: number) {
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
    const cut = -ry + lid * ry * 0.9;
    g.save();
    g.globalAlpha = 1 - arc;
    g.beginPath();
    g.rect(-35, cut - 0.1, 70, 75);
    g.clip();
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(gazeX * lid, gazeY * lid, rx, ry, 0, 0, TAU);
    g.fill();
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
      g.fillStyle = INK;
      g.beginPath();
      g.ellipse(p.lookX * innerX * 0.52, -p.lookY * innerY * 0.64, pupil, pupil * (1 - arc) + 0.05, 0, 0, TAU);
      g.fill();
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
      g.moveTo(-span, cut + 0.8);
      g.quadraticCurveTo(0, cut - 2, span, cut + 0.6);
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

  private mouth(p: FaceParams) {
    const g = this.g;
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

  dispose() {
    this.tex.dispose();
    this.mesh.material.dispose();
    this.mesh.geometry.dispose();
  }
}
