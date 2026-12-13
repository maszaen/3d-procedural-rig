/**
 * np01/tubes.ts — Builder geometri tabung meruncing yang digabung (satu BufferGeometry untuk ribuan cabang).
 * Frame parallel-transport (tanpa puntiran), tutup ujung membulat, atribut per-vertex untuk shader:
 *   aPath  = jarak sepanjang jalur dari akar neuron (satuan dunia) → animasi sinyal berjalan
 *   aId    = indeks objek (neuron / pembuluh) → jadwal aktivitas per objek
 *   aKind  = 0 dendrit, 1 axon, 2 soma, 3 duri, 4 bouton, 5 arteri, 6 vena (bebas dipakai)
 */
import * as THREE from 'three';

export class TubeBatch {
  pos: number[] = [];
  nor: number[] = [];
  path: number[] = [];
  id: number[] = [];
  kind: number[] = [];
  branch: number[] = [];
  idx: number[] = [];

  get vertexCount() {
    return this.pos.length / 3;
  }

  /**
   * Tambah tabung melalui `pts` dengan radius `radii[i]`. `path0` = jarak jalur di titik pertama.
   * `capStart`/`capEnd` menutup ujung dengan setengah bola pipih. Mengembalikan panjang total.
   */
  addTube(
    pts: THREE.Vector3[],
    radii: number[],
    opts: { radial?: number; path0?: number; id?: number; kind?: number; branch?: number; capStart?: boolean; capEnd?: boolean; pathDir?: 1 | -1 } = {}
  ): number {
    const radial = opts.radial ?? 8;
    const n = pts.length;
    if (n < 2) return 0;
    const id = opts.id ?? 0, kind = opts.kind ?? 0, branch = opts.branch ?? 0;
    const T: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      T.push(new THREE.Vector3().subVectors(b, a).normalize());
    }
    // parallel transport
    const N: THREE.Vector3[] = [];
    const B: THREE.Vector3[] = [];
    const up = Math.abs(T[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    let nrm = new THREE.Vector3().crossVectors(T[0], up).normalize();
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        const axis = new THREE.Vector3().crossVectors(T[i - 1], T[i]);
        const s = axis.length();
        if (s > 1e-6) {
          axis.divideScalar(s);
          const ang = Math.acos(THREE.MathUtils.clamp(T[i - 1].dot(T[i]), -1, 1));
          nrm.applyAxisAngle(axis, ang);
        }
      }
      N.push(nrm.clone());
      B.push(new THREE.Vector3().crossVectors(T[i], nrm).normalize());
    }
    const dist: number[] = [0];
    for (let i = 1; i < n; i++) dist.push(dist[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const p0 = opts.path0 ?? 0;
    const dir = opts.pathDir ?? 1;
    const pathAt = (d: number) => p0 + dir * d;

    const ring = (c: THREE.Vector3, r: number, Ni: THREE.Vector3, Bi: THREE.Vector3, pv: number, tilt?: THREE.Vector3, tiltAmt = 0) => {
      const base = this.vertexCount;
      for (let k = 0; k < radial; k++) {
        const a = (k / radial) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const nx = Ni.x * ca + Bi.x * sa, ny = Ni.y * ca + Bi.y * sa, nz = Ni.z * ca + Bi.z * sa;
        this.pos.push(c.x + nx * r, c.y + ny * r, c.z + nz * r);
        if (tilt) {
          const v = new THREE.Vector3(nx, ny, nz).multiplyScalar(1 - tiltAmt).addScaledVector(tilt, tiltAmt).normalize();
          this.nor.push(v.x, v.y, v.z);
        } else this.nor.push(nx, ny, nz);
        this.path.push(pv);
        this.id.push(id);
        this.kind.push(kind);
        this.branch.push(branch);
      }
      return base;
    };
    const stitch = (r0: number, r1: number) => {
      for (let k = 0; k < radial; k++) {
        const k1 = (k + 1) % radial;
        this.idx.push(r0 + k, r0 + k1, r1 + k, r0 + k1, r1 + k1, r1 + k);
      }
    };
    const pole = (c: THREE.Vector3, nrmv: THREE.Vector3, pv: number) => {
      const i0 = this.vertexCount;
      this.pos.push(c.x, c.y, c.z);
      this.nor.push(nrmv.x, nrmv.y, nrmv.z);
      this.path.push(pv);
      this.id.push(id);
      this.kind.push(kind);
      this.branch.push(branch);
      return i0;
    };

    let prev = -1;
    // tutup awal (setengah bola 3 cincin)
    if (opts.capStart) {
      const back = T[0].clone().negate();
      const tip = pole(pts[0].clone().addScaledVector(back, radii[0]), back, pathAt(0));
      let lastRing = -1;
      for (let s = 1; s <= 3; s++) {
        const ang = (s / 3) * Math.PI * 0.5;
        const rr = radii[0] * Math.sin(ang);
        const off = radii[0] * Math.cos(ang);
        const ri = ring(pts[0].clone().addScaledVector(back, off), rr, N[0], B[0], pathAt(0), back, Math.cos(ang));
        if (lastRing < 0) {
          for (let k = 0; k < radial; k++) this.idx.push(tip, ri + ((k + 1) % radial), ri + k);
        } else stitch(lastRing, ri);
        lastRing = ri;
      }
      prev = lastRing;
    }
    for (let i = 0; i < n; i++) {
      const ri = ring(pts[i], radii[i], N[i], B[i], pathAt(dist[i]));
      if (prev >= 0) stitch(prev, ri);
      prev = ri;
    }
    if (opts.capEnd) {
      const fwd = T[n - 1];
      let lastRing = prev;
      for (let s = 2; s >= 1; s--) {
        const ang = (s / 3) * Math.PI * 0.5;
        const rr = radii[n - 1] * Math.sin(ang);
        const off = radii[n - 1] * Math.cos(ang);
        const ri = ring(pts[n - 1].clone().addScaledVector(fwd, off), rr, N[n - 1], B[n - 1], pathAt(dist[n - 1]), fwd, Math.cos(ang));
        stitch(lastRing, ri);
        lastRing = ri;
      }
      const tip = pole(pts[n - 1].clone().addScaledVector(fwd, radii[n - 1]), fwd, pathAt(dist[n - 1]));
      for (let k = 0; k < radial; k++) this.idx.push(lastRing + k, lastRing + ((k + 1) % radial), tip);
    }
    return dist[n - 1];
  }

  /** Tambah geometri bebas (mis. soma) dengan atribut seragam. */
  addMesh(geo: THREE.BufferGeometry, matrix: THREE.Matrix4, attrs: { path: number; id: number; kind: number; branch?: number }) {
    const g = geo.index ? geo : geo;
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    const nn = g.getAttribute('normal') as THREE.BufferAttribute;
    const nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const base = this.vertexCount;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix);
      this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nn, i).applyMatrix3(nm).normalize();
      this.nor.push(v.x, v.y, v.z);
      this.path.push(attrs.path);
      this.id.push(attrs.id);
      this.kind.push(attrs.kind);
      this.branch.push(attrs.branch ?? 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aPath', new THREE.Float32BufferAttribute(this.path, 1));
    g.setAttribute('aId', new THREE.Float32BufferAttribute(this.id, 1));
    g.setAttribute('aKind', new THREE.Float32BufferAttribute(this.kind, 1));
    g.setAttribute('aBranch', new THREE.Float32BufferAttribute(this.branch, 1));
    const big = this.vertexCount > 65535;
    g.setIndex(big ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** Catmull-Rom resample: titik halus berjarak ±`step` dari polyline kasar. */
export function resample(pts: THREE.Vector3[], step: number): THREE.Vector3[] {
  if (pts.length < 2) return pts.slice();
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const len = curve.getLength();
  const n = Math.max(2, Math.ceil(len / step) + 1);
  return curve.getSpacedPoints(n - 1);
}
