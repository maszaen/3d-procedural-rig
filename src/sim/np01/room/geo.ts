/**
 * np01/room/geo.ts — Helper geometri arsitektural & furnitur.
 *   • sweepProfile: profil 2D (x = keluar dari dinding, y = naik) disapu sepanjang polyline 3D dengan sambungan MITER
 *     (terbuka/tertutup) → crown molding, baseboard, chair rail, bingkai panel, kusen pintu, bingkai lukisan.
 *   • profil klasik siap pakai (ogee, cove, bead, torus) dalam meter.
 *   • raisedPanel: panel bertepi miring (field menonjol) untuk pintu & wainscot.
 *   • bevelBox: kotak dengan tepi membulat (RoundedBoxGeometry).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type P2 = [number, number];

/** sapu profil sepanjang path. `up` = arah "y" profil; arah "x" profil = normal keluar (kiri dari arah jalan × up). */
export function sweepProfile(path: THREE.Vector3[], profile: P2[], up = new THREE.Vector3(0, 1, 0), closed = false, outward?: THREE.Vector3[]): THREE.BufferGeometry {
  const n = path.length;
  const m = profile.length;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  // panjang profil kumulatif untuk UV v
  const pl: number[] = [0];
  for (let j = 1; j < m; j++) pl.push(pl[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  let along = 0;
  const ring = (i: number) => {
    const prev = path[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const next = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const p = path[i];
    const dIn = new THREE.Vector3().subVectors(p, prev);
    const dOut = new THREE.Vector3().subVectors(next, p);
    if (dIn.lengthSq() < 1e-12) dIn.copy(dOut);
    if (dOut.lengthSq() < 1e-12) dOut.copy(dIn);
    dIn.normalize();
    dOut.normalize();
    const oIn = outward ? outward[i] : new THREE.Vector3().crossVectors(up, dIn).normalize();
    const oOut = outward ? outward[i] : new THREE.Vector3().crossVectors(up, dOut).normalize();
    const miter = oIn.clone().add(oOut).normalize();
    const scale = 1 / Math.max(0.2, miter.dot(oOut));
    if (i > 0) along += path[i].distanceTo(path[i - 1]);
    for (let j = 0; j < m; j++) {
      const [px, py] = profile[j];
      const v = p.clone().addScaledVector(miter, px * scale).addScaledVector(up, py);
      pos.push(v.x, v.y, v.z);
      uv.push(along, pl[j]);
    }
  };
  for (let i = 0; i < n; i++) ring(i);
  if (closed) ring(0);
  const rings = closed ? n + 1 : n;
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < m - 1; j++) {
      const a = i * m + j, b = (i + 1) * m + j, c = (i + 1) * m + j + 1, d = i * m + j + 1;
      idx.push(a, d, b, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Busur halus dari (cx,cy) radius r, sudut a0→a1 (rad), n titik. */
function arc(cx: number, cy: number, r: number, a0: number, a1: number, n: number): P2[] {
  const out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

/** Profil-profil klasik (x = proyeksi dari dinding, y = tinggi), dimulai di dinding (x=0) bawah, berakhir di dinding atas. */
export const PROFILES = {
  /** baseboard 22 cm: plinth + ogee atas + bead */
  baseboard(): P2[] {
    return [[0, 0], [0.018, 0], [0.018, 0.16], [0.014, 0.165], ...arc(0.014, 0.18, 0.012, -Math.PI / 2, Math.PI / 2, 8).map(([x, y]) => [x + 0.002, y] as P2), [0.008, 0.195], ...arc(0.008, 0.207, 0.006, -Math.PI / 2, Math.PI / 2, 6), [0, 0.215]];
  },
  /** chair rail (dado) 7 cm */
  chairRail(): P2[] {
    return [[0, 0], [0.012, 0.004], ...arc(0.016, 0.02, 0.012, -Math.PI / 2, Math.PI / 2, 10), [0.022, 0.035], ...arc(0.018, 0.05, 0.016, -Math.PI / 2, Math.PI / 2, 10), [0.008, 0.068], [0, 0.07]];
  },
  /** crown molding 26 cm: cove besar + ogee + fillet (y naik ke langit-langit, x proyeksi bertambah ke atas) */
  crown(): P2[] {
    const pts: P2[] = [[0, 0], [0.012, 0.005], [0.016, 0.02]];
    pts.push(...arc(0.016, 0.05, 0.03, -Math.PI / 2, 0, 8).map(([x, y]) => [x + 0.0, y] as P2));
    pts.push([0.05, 0.06], [0.055, 0.075]);
    // cove besar
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      pts.push([0.055 + 0.11 * (1 - Math.cos((t * Math.PI) / 2)), 0.075 + 0.13 * Math.sin((t * Math.PI) / 2)]);
    }
    pts.push([0.17, 0.215], [0.19, 0.22], [0.19, 0.24], [0.2, 0.245], [0.2, 0.26], [0, 0.26]);
    return pts;
  },
  /** bingkai panel (picture-frame molding) 4 cm */
  panelFrame(): P2[] {
    return [[0, 0], [0.006, 0], ...arc(0.006, 0.012, 0.012, -Math.PI / 2, 0, 6), [0.018, 0.016], ...arc(0.012, 0.03, 0.008, 0, Math.PI / 2, 6), [0.004, 0.038], [0, 0.04]];
  },
  /** kusen/arsitraf pintu & jendela 11 cm (x = tebal ke ruang, y = lebar) */
  casing(): P2[] {
    return [[0, 0], [0.022, 0], [0.026, 0.006], [0.026, 0.02], ...arc(0.022, 0.03, 0.006, -0.2, Math.PI / 2, 5), [0.018, 0.045], [0.018, 0.08], ...arc(0.014, 0.09, 0.006, -0.2, Math.PI / 2, 5), [0.008, 0.105], [0, 0.11]];
  },
  /** bingkai lukisan emas berukir 9 cm */
  gildedFrame(): P2[] {
    return [[0, 0], [0.012, 0], ...arc(0.02, 0.012, 0.012, Math.PI, Math.PI / 2, 6), [0.03, 0.03], ...arc(0.03, 0.05, 0.02, -Math.PI / 2, Math.PI / 2, 10), [0.022, 0.075], [0.026, 0.085], [0.008, 0.09], [0, 0.09]];
  },
};

/** Persegi panjang (path tertutup) di bidang yang ditentukan origin + sumbu u, v. */
export function rectPath(o: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, w: number, h: number) {
  return [o.clone(), o.clone().addScaledVector(u, w), o.clone().addScaledVector(u, w).addScaledVector(v, h), o.clone().addScaledVector(v, h)];
}

/** Kotak tepi membulat (dimensi penuh). */
export function bevelBox(w: number, h: number, d: number, r = 0.006, seg = 2) {
  return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
}

/**
 * Panel tinggi (raised panel) di bidang XY, menghadap +Z: dasar tebal `t`, field tengah menonjol dengan tepi miring.
 * Lebar w, tinggi h, lebar bevel b, tinggi field f.
 */
export function raisedPanel(w: number, h: number, b = 0.045, f = 0.012, t = 0.012) {
  const sh = new THREE.Shape();
  const r = 0.004;
  sh.moveTo(-w / 2 + r, -h / 2);
  sh.lineTo(w / 2 - r, -h / 2);
  sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  sh.lineTo(w / 2, h / 2 - r);
  sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  sh.lineTo(-w / 2 + r, h / 2);
  sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  sh.lineTo(-w / 2, -h / 2 + r);
  sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const base = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 4 });
  const fw = w - 2 * b, fh = h - 2 * b;
  const fs = new THREE.Shape();
  fs.moveTo(-fw / 2, -fh / 2);
  fs.lineTo(fw / 2, -fh / 2);
  fs.lineTo(fw / 2, fh / 2);
  fs.lineTo(-fw / 2, fh / 2);
  fs.closePath();
  // field dengan bevel lebar = tepi miring klasik
  const field = new THREE.ExtrudeGeometry(fs, { depth: f * 0.3, bevelEnabled: true, bevelThickness: f * 0.7, bevelSize: b * 0.85, bevelOffset: -b * 0.85 + 0.002, bevelSegments: 3, curveSegments: 4 });
  field.translate(0, 0, t);
  // bevel field mengarah keluar (bevelOffset negatif + bevelSize) → dari tepi field menurun ke dasar
  const g = mergeGeometries([base.toNonIndexed(), field.toNonIndexed()], false)!;
  g.computeVertexNormals();
  base.dispose();
  field.dispose();
  return g;
}

/** Lathe dari profil (radius, y). */
export function lathe(profile: P2[], seg = 48) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y)), seg);
  g.computeVertexNormals();
  return g;
}

/** Gabung geometri (non-indexed aman). Atribut disamakan: position, normal, uv. */
export function merge(geos: THREE.BufferGeometry[]) {
  const norm = geos.map((g) => {
    const x = g.index ? g.toNonIndexed() : g.clone();
    if (!x.getAttribute('normal')) x.computeVertexNormals();
    if (!x.getAttribute('uv')) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(x.getAttribute('position').count * 2), 2));
    for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') x.deleteAttribute(k);
    return x;
  });
  const out = mergeGeometries(norm, false)!;
  norm.forEach((g) => g.dispose());
  return out;
}

/** Terapkan transform (posisi, rotasi Euler, skala) ke salinan geometri. */
export function xf(g: THREE.BufferGeometry, p: [number, number, number], r: [number, number, number] = [0, 0, 0], s: [number, number, number] = [1, 1, 1]) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));
  const c = g.clone();
  c.applyMatrix4(m);
  return c;
}
