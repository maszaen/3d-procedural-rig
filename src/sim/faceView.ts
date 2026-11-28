/** Fitur wajah digambar dalam tampak depan, dengan jari-jari kepala 100 satuan. */
import * as THREE from 'three';
import type { FaceParams } from './face';
import { clamp, lerp } from './mathx';
import { shapeHead } from './headShape';

const INK = '#392638';
const RES = 512;
const TAU = 2 * Math.PI;

export class FaceView {
  readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshToonMaterial>;
  private g: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private drawnVersion = -1;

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
    this.eye(p, -1, p.lidR, p.browYR, p.browTiltR);
    this.eye(p, 1, p.lidL, p.browYL, p.browTiltL);
    this.mouth(p);
    g.restore();
    this.tex.needsUpdate = true;
  }

  private eye(p: FaceParams, side: number, lidAmount: number, browY: number, browTilt: number) {
    const g = this.g;
    const ring = clamp(p.eyeRing, 0, 1);
    const happy = clamp(p.happy, 0, 1);
    const lid = clamp(lidAmount, 0, 1);
    const open = clamp(p.eyeOpen, 0, 1);
    const rx = lerp(12.1, 26.2, ring) * p.eyeSize;
    // Jaga sedikit ruang di pangkal hidung, bahkan saat kedua mata membulat penuh.
    const x = side * Math.max(25.5, rx + 1.9);
    const y = -3;

    // Alis berupa bidang tinta: pangkal tebal, punggung melengkung, ekor menipis.
    g.save();
    g.translate(x, y - 27 - 9 * ring - 10 * browY);
    g.scale(side, 1);
    g.rotate(browTilt * 0.53);
    g.scale(1.26, 1.24);
    const arch = 1.8 + p.browCurve * 5.5;
    g.fillStyle = INK;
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
    const gazeX = p.lookX * 4.5 * (1 - ring);
    const gazeY = -p.lookY * 4.5 * (1 - ring);
    g.translate(x + gazeX * (1 - lid), y + gazeY * (1 - lid));
    // Lengkung kedip melebar menjadi lengkung senyum.
    const arc = Math.max(1 - open, happy);
    const ry = Math.max(0.35, lerp(16.7, 27.3, ring) * p.eyeSize * (1 - arc));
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
      const innerX = (rx - 4.2) * ring;
      const innerY = Math.max(0.1, ry - 4.2 * (1 - arc)) * ring;
      g.beginPath();
      g.ellipse(0, 0, innerX, innerY, 0, 0, TAU);
      g.fillStyle = '#fff5e8';
      g.fill();
      g.save();
      g.clip();
      const pupil = 6.3 * p.pupil;
      g.fillStyle = INK;
      g.beginPath();
      g.ellipse(p.lookX * innerX * 0.52, -p.lookY * innerY * 0.64, pupil, pupil * (1 - arc) + 0.05, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    g.restore();

    if (lid > 0.01) {
      // Kelopak memanjang ke samping dan sedikit melengkung di atas oval.
      const span = rx * Math.sqrt(Math.max(0, 1 - (cut / ry) ** 2)) + 7 * lid;
      g.globalAlpha = Math.min(1, 4 * lid) * (1 - arc);
      g.strokeStyle = INK;
      g.lineWidth = 5.2;
      g.beginPath();
      g.moveTo(-span, cut + 0.8);
      g.quadraticCurveTo(0, cut - 2, span, cut + 0.6);
      g.stroke();
    }
    if (arc > 0.01) {
      g.globalAlpha = arc;
      g.strokeStyle = INK;
      g.lineWidth = 4.8;
      const span = lerp(rx, 18, happy);
      g.beginPath();
      g.moveTo(-span, 3.4 * happy);
      g.bezierCurveTo(-span * 0.35, -1.5 - 15 * happy, span * 0.43, -1.5 - 16 * happy, span, 3.4 * happy);
      g.stroke();
    }
    g.restore();
  }

  private mouth(p: FaceParams) {
    const g = this.g;
    const w = 4.5 + 40 * clamp(p.mouthW, 0, 1.25);
    const open = clamp(p.mouthOpen, 0, 1.25);
    const round = clamp(p.mouthRound, 0, 1);
    const smile = p.mouthCurve;
    const corner = -5 * smile;
    const arch = 6.5 * smile;
    const top = arch - open * lerp(3, 19, round);
    const bottom = arch + open * lerp(36, 19, round);
    const tangent = w * lerp(0.55, 1, round);
    g.save();
    g.translate(-2 * p.mouthSkew, 35);
    g.rotate(-p.mouthSkew * 0.42);
    g.scale(1.30, 1.26);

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
    g.strokeStyle = INK;
    g.lineWidth = 2.5;
    g.stroke(opening);
    g.restore();
  }

  dispose() {
    this.tex.dispose();
    this.mesh.material.dispose();
    this.mesh.geometry.dispose();
  }
}
