/**
 * np01/brainModel.ts — Otak manusia prosedural tingkat hero (satuan mm, diskalakan oleh induk).
 *
 *   • 2 hemisfer serebrum: icosphere level 7 (163.842 vertex/hemisfer), bentuk anatomis `hemiBase`,
 *     gyri/sulci dari pola reaction-diffusion offline (public/models/np01/brain_{L,R}.bin), fisura Sylvius,
 *     sulcus sentral/presentral/postsentral eksplisit.
 *   • Serebelum: dua hemisfer + vermis, folia sejajar rapat, fisura primer yang lebih dalam.
 *   • Batang otak: mesensefalon → pons (serat transversal) → medula (piramid), condong ke belakang-bawah.
 *   • Pembuluh: cabang kortikal arteri serebri media keluar dari fisura Sylvius (naik ke frontal/parietal,
 *     turun ke temporal) + vena serebri superior yang mengalir ke garis tengah atas (sinus sagital superior).
 *   • Material korteks: basah (clearcoat), crown merah muda-krem ↔ dasar sulcus lebih gelap (AO), belang halus,
 *     plus uniform aktivitas neural (cyan) untuk Take C.
 */
import * as THREE from 'three';
import { icosphere, hemiBase, HEMI_CX, gyrusProfile, mulberry32, smooth, type ShapeOut, type Ico } from './brainShape';
import { TubeBatch, resample } from './tubes';
import { GLSL_NOISE } from './glsl';

export interface BrainData {
  L: Float32Array;
  R: Float32Array;
}

let dataPromise: Promise<BrainData> | null = null;
export function loadBrainData(): Promise<BrainData> {
  if (!dataPromise) {
    const get = (s: string) =>
      fetch(`/models/np01/brain_${s}_d.bin`).then((r) => {
        if (!r.ok) throw new Error(`brain_${s}_d.bin ${r.status}`);
        return r.arrayBuffer();
      });
    dataPromise = Promise.all([get('L'), get('R')]).then(([l, r]) => ({ L: new Float32Array(l), R: new Float32Array(r) }));
  }
  return dataPromise;
}


let ico7: Ico | null = null;
const getIco7 = () => (ico7 ??= icosphere(7));

export interface BrainGeometries {
  hemiL: THREE.BufferGeometry;
  hemiR: THREE.BufferGeometry;
  cerebellum: THREE.BufferGeometry;
  stem: THREE.BufferGeometry;
  vessels: THREE.BufferGeometry;
  patch: THREE.BufferGeometry | null;
}

let geoCache: BrainGeometries | null = null;

/** Titik permukaan analitis (koordinat otak) dari arah satuan & jarak bertanda D — untuk subdivisi patch. */
function evalSurface(dx: number, dy: number, dz: number, D: number, side: 1 | -1, out: THREE.Vector3) {
  const t: ShapeOut = { x: 0, y: 0, z: 0, pin: 0, groove: 0, lateral: 0 };
  hemiBase(dx, dy, dz, t);
  const d = new THREE.Vector3(dx, dy, dz);
  const tA = new THREE.Vector3(-dy, dx, 0);
  if (tA.lengthSq() < 1e-8) tA.set(0, -dz, dy);
  tA.normalize();
  const tB = new THREE.Vector3().crossVectors(d, tA).normalize();
  const e = 0.0015;
  const a: ShapeOut = { ...t }, b: ShapeOut = { ...t };
  const dA = d.clone().addScaledVector(tA, e).normalize(), dB = d.clone().addScaledVector(tB, e).normalize();
  hemiBase(dA.x, dA.y, dA.z, a);
  hemiBase(dB.x, dB.y, dB.z, b);
  const n = new THREE.Vector3().crossVectors(new THREE.Vector3(b.x - t.x, b.y - t.y, b.z - t.z), new THREE.Vector3(a.x - t.x, a.y - t.y, a.z - t.z)).normalize();
  if (n.dot(new THREE.Vector3(t.x + 14, t.y, t.z)) < 0) n.negate();
  const disp = gyrusProfile(D) + t.groove;
  out.set(t.x, t.y, t.z).addScaledVector(n, -disp);
  out.x = side > 0 ? out.x + HEMI_CX : -(out.x + HEMI_CX);
  return disp;
}

/** Patch korteks resolusi sangat tinggi di sekitar `center` (koordinat otak): subdivisi analitis `levels` tingkat. */
export interface PatchSpec { center: THREE.Vector3; radius: number; levels: number; innerRadius?: number; innerLevels?: number }
let patchGeo: THREE.BufferGeometry | null = null;

function buildHemisphere(D: Float32Array, side: 1 | -1, patch?: PatchSpec): THREE.BufferGeometry {
  const ico = getIco7();
  const n = ico.pos.length / 3;
  const base = new Float32Array(n * 3);
  const groove = new Float32Array(n);
  const tmp: ShapeOut = { x: 0, y: 0, z: 0, pin: 0, groove: 0, lateral: 0 };
  for (let i = 0; i < n; i++) {
    hemiBase(ico.pos[i * 3], ico.pos[i * 3 + 1], ico.pos[i * 3 + 2], tmp);
    base[i * 3] = tmp.x;
    base[i * 3 + 1] = tmp.y;
    base[i * 3 + 2] = tmp.z;
    groove[i] = tmp.groove;
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(base, 3));
  bg.setIndex(new THREE.BufferAttribute(ico.idx, 1));
  bg.computeVertexNormals();
  const bn = bg.getAttribute('normal') as THREE.BufferAttribute;

  const pos = new Float32Array(n * 3);
  const cav = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const d = gyrusProfile(D[i]) + groove[i];
    let x = base[i * 3] - bn.getX(i) * d;
    const y = base[i * 3 + 1] - bn.getY(i) * d;
    const z = base[i * 3 + 2] - bn.getZ(i) * d;
    x = side > 0 ? x + HEMI_CX : -(x + HEMI_CX);
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    cav[i] = Math.min(1, d / 9.5);
  }
  bg.dispose();
  let index = ico.idx;
  if (side < 0) {
    index = new Uint32Array(ico.idx);
    for (let i = 0; i < index.length; i += 3) {
      const t = index[i + 1];
      index[i + 1] = index[i + 2];
      index[i + 2] = t;
    }
  }
  if (patch) {
    // pisahkan segitiga di dalam radius patch → disubdivisi analitis; sisanya tetap di mesh utama
    const keep: number[] = [];
    const sel: number[] = [];
    const c = patch.center;
    for (let f = 0; f < index.length; f += 3) {
      const a = index[f], b2 = index[f + 1], cc = index[f + 2];
      const mx = (pos[a * 3] + pos[b2 * 3] + pos[cc * 3]) / 3, my = (pos[a * 3 + 1] + pos[b2 * 3 + 1] + pos[cc * 3 + 1]) / 3, mz = (pos[a * 3 + 2] + pos[b2 * 3 + 2] + pos[cc * 3 + 2]) / 3;
      if (Math.hypot(mx - c.x, my - c.y, mz - c.z) < patch.radius) sel.push(a, b2, cc); else keep.push(a, b2, cc);
    }
    index = new Uint32Array(keep);
    patchGeo = subdividePatch(ico, D, pos, sel, side, patch);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aCav', new THREE.BufferAttribute(cav, 1));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function subdividePatch(ico: Ico, D: Float32Array, pos: Float32Array, tris: number[], side: 1 | -1, spec: PatchSpec) {
  // simpul: arah satuan, D, posisi akhir
  const dir: number[] = [], dd: number[] = [], P: number[] = [], cav: number[] = [];
  const remap = new Map<number, number>();
  const vid = (i: number) => {
    let k = remap.get(i);
    if (k === undefined) {
      k = dd.length;
      remap.set(i, k);
      dir.push(ico.pos[i * 3], ico.pos[i * 3 + 1], ico.pos[i * 3 + 2]);
      dd.push(D[i]);
      // vertex asli juga dievaluasi analitis (normal konsisten dengan titik tengah) — kecuali dekat tepi patch
      const tmp = new THREE.Vector3();
      const disp = evalSurface(ico.pos[i * 3], ico.pos[i * 3 + 1], ico.pos[i * 3 + 2], D[i], side, tmp);
      const ox = pos[i * 3], oy = pos[i * 3 + 1], oz = pos[i * 3 + 2];
      const r0 = Math.hypot(ox - spec.center.x, oy - spec.center.y, oz - spec.center.z);
      const w0 = 1 - smooth(spec.radius * 0.62, spec.radius * 0.86, r0);
      P.push(ox + (tmp.x - ox) * w0, oy + (tmp.y - oy) * w0, oz + (tmp.z - oz) * w0);
      cav.push(Math.min(1, disp / 9.5));
    }
    return k;
  };
  let T: number[] = tris.map(vid);
  const c = spec.center;
  const tmp = new THREE.Vector3();
  let R = spec.radius;
  const totalLevels = spec.levels + (spec.innerLevels ?? 0);
  let frozen: number[] = [];
  for (let L = 0; L < totalLevels; L++) {
    if (L === spec.levels && spec.innerRadius) {
      // lapis dalam: hanya segitiga dekat situs yang dihaluskan lagi (tepinya tetap linear → tanpa retak)
      R = spec.innerRadius;
      const inner: number[] = [];
      for (let f = 0; f < T.length; f += 3) {
        const a = T[f], b = T[f + 1], cc = T[f + 2];
        const mx = (P[a * 3] + P[b * 3] + P[cc * 3]) / 3, my = (P[a * 3 + 1] + P[b * 3 + 1] + P[cc * 3 + 1]) / 3, mz = (P[a * 3 + 2] + P[b * 3 + 2] + P[cc * 3 + 2]) / 3;
        if (Math.hypot(mx - c.x, my - c.y, mz - c.z) < R) inner.push(a, b, cc); else frozen.push(a, b, cc);
      }
      T = inner;
    }
    const mids = new Map<number, number>();
    const mid = (a: number, b: number) => {
      const lo = Math.min(a, b), hi = Math.max(a, b);
      const key = lo * 2097152 + hi;
      const hit = mids.get(key);
      if (hit !== undefined) return hit;
      let x = dir[a * 3] + dir[b * 3], y = dir[a * 3 + 1] + dir[b * 3 + 1], z = dir[a * 3 + 2] + dir[b * 3 + 2];
      const l = Math.hypot(x, y, z);
      x /= l; y /= l; z /= l;
      const Dm = (dd[a] + dd[b]) / 2;
      const lx = (P[a * 3] + P[b * 3]) / 2, ly = (P[a * 3 + 1] + P[b * 3 + 1]) / 2, lz = (P[a * 3 + 2] + P[b * 3 + 2]) / 2;
      const disp = evalSurface(x, y, z, Dm, side, tmp);
      const r = Math.hypot(lx - c.x, ly - c.y, lz - c.z);
      const w = 1 - smooth(R * 0.62, R * 0.86, r);
      const k = dd.length;
      dir.push(x, y, z);
      dd.push(Dm);
      P.push(lx + (tmp.x - lx) * w, ly + (tmp.y - ly) * w, lz + (tmp.z - lz) * w);
      cav.push(Math.min(1, disp / 9.5));
      mids.set(key, k);
      return k;
    };
    const N: number[] = [];
    for (let f = 0; f < T.length; f += 3) {
      const a = T[f], b = T[f + 1], cc = T[f + 2];
      const ab = mid(a, b), bc = mid(b, cc), ca = mid(cc, a);
      N.push(a, ab, ca, b, bc, ab, cc, ca, bc, ab, bc, ca);
    }
    T = N;
  }
  T = frozen.concat(T);
  frozen = [];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aCav', new THREE.Float32BufferAttribute(cav, 1));
  g.setIndex(new THREE.Uint32BufferAttribute(T, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Serebelum: pusat (0,−43,−47) mm. Folia = alur sejajar mengelilingi sumbu lateral. */
function buildCerebellum(): THREE.BufferGeometry {
  const ico = icosphere(6);
  const n = ico.pos.length / 3;
  const pos = new Float32Array(n * 3);
  const cav = new Float32Array(n);
  const C = new THREE.Vector3(0, -43, -47);
  for (let i = 0; i < n; i++) {
    const dx = ico.pos[i * 3], dy = ico.pos[i * 3 + 1], dz = ico.pos[i * 3 + 2];
    let x = dx * 51, y = dy * (dy > 0 ? 24 : 21), z = dz * (dz > 0 ? 25 : 30);
    // dua hemisfer serebelum: lekuk vermis di tengah belakang & bawah
    const mid = Math.exp(-(x * x) / 90);
    z += 4.5 * mid * smooth(0.1, -0.8, dz);
    y += 3.5 * mid * smooth(-0.1, -0.9, dy);
    // muka depan: cekungan untuk batang otak / ventrikel IV
    const front = smooth(0.15, 0.85, dz) * Math.exp(-(x * x) / 260);
    z -= 11 * front;
    // atas rata di bawah tentorium
    y = Math.min(y, 17 + 0.08 * z);
    const phi = Math.atan2(y, -z);
    const wob = 0.55 * Math.sin(x * 0.11 + phi * 3) + 0.35 * Math.sin(x * 0.27 - phi * 5) + 0.25 * Math.sin(x * 0.53);
    const f = Math.cos(phi * 44 + wob);
    const folia = smooth(0.55, 1, f) * 1.5;
    const primary = Math.exp(-((phi - 0.95) ** 2) / 0.004) * 4.2 + Math.exp(-((phi + 0.35) ** 2) / 0.004) * 3.2;
    const d = folia + primary + 2.2 * mid * 0.3;
    const r = Math.hypot(x, y, z) || 1;
    x -= (x / r) * d;
    y -= (y / r) * d;
    z -= (z / r) * d;
    pos[i * 3] = x + C.x;
    pos[i * 3 + 1] = y + C.y;
    pos[i * 3 + 2] = z + C.z;
    cav[i] = Math.min(1, folia / 1.5 * 0.7 + primary / 4.2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aCav', new THREE.BufferAttribute(cav, 1));
  g.setIndex(new THREE.BufferAttribute(ico.idx, 1));
  g.computeVertexNormals();
  return g;
}

/** Batang otak: lathe profil + pons menonjol ke depan (serat transversal) + piramid medula. */
function buildStem(): THREE.BufferGeometry {
  const prof: Array<[number, number]> = [
    [0.1, -14], [8, -14.5], [11, -17], [12.5, -22], [13.5, -28], [16, -33], [17, -38], [16.2, -44], [13, -49],
    [10.5, -53], [9.6, -60], [8.8, -68], [8, -76], [7.4, -84], [0.1, -86],
  ];
  const pts = prof.map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 72);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const cav = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ang = Math.atan2(x, z); // 0 = depan
    const front = Math.max(0, Math.cos(ang));
    const pons = smooth(-28, -36, y) * smooth(-50, -42, y);
    z += 6 * pons * front;
    // serat transversal pons
    const fib = pons * front * (0.5 + 0.5 * Math.cos(y * 2.4));
    const r = Math.hypot(x, z) || 1;
    x += (x / r) * 0.5 * fib;
    z += (z / r) * 0.5 * fib;
    // piramid medula: dua tonjolan depan
    const med = smooth(-51, -56, y);
    const pyr = med * (Math.exp(-((ang - 0.22) ** 2) / 0.02) + Math.exp(-((ang + 0.22) ** 2) / 0.02));
    x += (x / r) * 1.6 * pyr;
    z += (z / r) * 1.6 * pyr;
    // condong: bawah bergeser ke belakang
    z -= 0.32 * (-14 - y);
    p.setXYZ(i, x, y, z - 8);
    cav[i] = 0.25 + 0.3 * fib;
  }
  g.setAttribute('aCav', new THREE.BufferAttribute(cav, 1));
  g.deleteAttribute('uv');
  // profil lathe menurun (y berkurang) → muka menghadap ke dalam; balik winding agar normal keluar
  const idx = g.index!;
  for (let i = 0; i < idx.count; i += 3) { const t = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, t); }
  g.computeVertexNormals();
  return g;
}

/** Titik permukaan crown hemisfer (mm, dunia-otak) dari arah satuan lokal hemisfer. */
function surf(d: THREE.Vector3, side: 1 | -1, out: THREE.Vector3, lift = 0.55) {
  const t: ShapeOut = { x: 0, y: 0, z: 0, pin: 0, groove: 0, lateral: 0 };
  hemiBase(d.x, d.y, d.z, t);
  // normal ≈ beda hingga
  const e = 0.004;
  const a: ShapeOut = { ...t }, b: ShapeOut = { ...t };
  const tA = new THREE.Vector3(-d.y, d.x, 0);
  if (tA.lengthSq() < 1e-6) tA.set(0, -d.z, d.y);
  tA.normalize();
  const tB = new THREE.Vector3().crossVectors(d, tA).normalize();
  const dA = d.clone().addScaledVector(tA, e).normalize();
  const dB = d.clone().addScaledVector(tB, e).normalize();
  hemiBase(dA.x, dA.y, dA.z, a);
  hemiBase(dB.x, dB.y, dB.z, b);
  const pa = new THREE.Vector3(a.x - t.x, a.y - t.y, a.z - t.z);
  const pb = new THREE.Vector3(b.x - t.x, b.y - t.y, b.z - t.z);
  const nrm = new THREE.Vector3().crossVectors(pb, pa).normalize();
  if (nrm.dot(new THREE.Vector3(t.x, t.y, t.z)) < 0) nrm.negate();
  // di dalam alur eksplisit (Sylvius) pembuluh ikut turun sebagian
  const sink = Math.min(t.groove, 5);
  out.set(t.x, t.y, t.z).addScaledVector(nrm, lift - sink);
  out.x = side > 0 ? out.x + HEMI_CX : -(out.x + HEMI_CX);
  return out;
}

function walkDirs(start: THREE.Vector3, init: THREE.Vector3, goal: THREE.Vector3 | null, steps: number, stepAng: number, wander: number, goalW: number, rnd: () => number) {
  const d = start.clone().normalize();
  const t = init.clone().addScaledVector(d, -init.dot(d)).normalize();
  const out: THREE.Vector3[] = [d.clone()];
  const rv = new THREE.Vector3();
  for (let s = 0; s < steps; s++) {
    if (goal) {
      const g = goal.clone().addScaledVector(d, -goal.dot(d));
      if (g.lengthSq() > 1e-8) t.lerp(g.normalize(), goalW).normalize();
    }
    rv.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5);
    rv.addScaledVector(d, -rv.dot(d));
    t.addScaledVector(rv, wander).normalize();
    d.addScaledVector(t, stepAng).normalize();
    t.addScaledVector(d, -t.dot(d)).normalize();
    out.push(d.clone());
  }
  return out;
}

function buildVessels(): THREE.BufferGeometry {
  const tb = new TubeBatch();
  const tmp: ShapeOut = { x: 0, y: 0, z: 0, pin: 0, groove: 0, lateral: 0 };
  const ico4 = icosphere(4);
  for (const side of [1, -1] as const) {
    const rnd = mulberry32(side > 0 ? 9011 : 7723);
    // titik keluar MCA di sepanjang fisura Sylvius (lateral)
    const cands: Array<{ d: THREE.Vector3; z: number }> = [];
    for (let i = 0; i < ico4.pos.length / 3; i++) {
      const d = new THREE.Vector3(ico4.pos[i * 3], ico4.pos[i * 3 + 1], ico4.pos[i * 3 + 2]);
      hemiBase(d.x, d.y, d.z, tmp);
      if (tmp.pin > 0.55 && tmp.x > 20 && tmp.groove > 6) cands.push({ d, z: tmp.z });
    }
    cands.sort((a, b) => b.z - a.z);
    const trunks = 9;
    const up = new THREE.Vector3(-0.35, 1, 0.05);
    const down = new THREE.Vector3(0.6, -1, -0.1);
    for (let k = 0; k < trunks && cands.length; k++) {
      const c = cands[Math.min(cands.length - 1, Math.floor(((k + 0.5) / trunks) * cands.length))];
      const goingUp = k % 3 !== 2;
      const goal = goingUp ? up.clone().add(new THREE.Vector3(0, 0, (rnd() - 0.5) * 0.6)) : down.clone().add(new THREE.Vector3(0, 0, (rnd() - 0.5) * 0.8));
      const dirs = walkDirs(c.d, goal, goal, goingUp ? 34 : 22, 0.022, 0.55, 0.12, rnd);
      const pts = dirs.map((d) => surf(d, side, new THREE.Vector3()));
      const sm = resample(pts, 0.7);
      const r0 = 0.26 + rnd() * 0.08;
      tb.addTube(sm, sm.map((_, i) => r0 * (1 - 0.62 * (i / (sm.length - 1)))), { radial: 7, kind: 5, capEnd: true });
      // cabang samping
      for (const at of [0.38, 0.66]) {
        const j = Math.floor(dirs.length * at);
        const side2 = rnd() < 0.5 ? 1 : -1;
        const tan = new THREE.Vector3().subVectors(dirs[Math.min(dirs.length - 1, j + 1)], dirs[j]).normalize();
        const perp = new THREE.Vector3().crossVectors(dirs[j], tan).multiplyScalar(side2);
        const bd = walkDirs(dirs[j], perp.lerp(tan, 0.45), null, 14 + Math.floor(rnd() * 8), 0.02, 0.7, 0, rnd);
        const bp = resample(bd.map((d) => surf(d, side, new THREE.Vector3(), 0.45)), 0.6);
        const rr = r0 * (1 - 0.62 * at) * 0.72;
        tb.addTube(bp, bp.map((_, i) => rr * (1 - 0.55 * (i / (bp.length - 1)))), { radial: 6, kind: 5, capEnd: true });
      }
    }
    // vena serebri superior → garis tengah atas
    const sss = new THREE.Vector3(-0.78, 0.62, 0);
    for (let k = 0; k < 7; k++) {
      const z0 = -0.75 + (k / 6) * 1.35 + (rnd() - 0.5) * 0.12;
      const start = new THREE.Vector3(0.92, -0.05 + rnd() * 0.35, z0).normalize();
      const goal = sss.clone().setZ(z0 * 0.8 + 0.08);
      const dirs = walkDirs(start, goal, goal, 40, 0.024, 0.45, 0.1, rnd);
      // berhenti saat mencapai tepi medial atas
      const pts: THREE.Vector3[] = [];
      for (const d of dirs) {
        hemiBase(d.x, d.y, d.z, tmp);
        pts.push(surf(d, side, new THREE.Vector3(), 0.7));
        if (tmp.x < -27 && tmp.y > 30) break;
      }
      if (pts.length < 4) continue;
      const sm = resample(pts, 0.8);
      tb.addTube(sm, sm.map((_, i) => 0.24 + 0.34 * (i / (sm.length - 1))), { radial: 8, kind: 6, capStart: true, capEnd: true });
    }
  }
  const g = tb.build();
  const kind = g.getAttribute('aKind') as THREE.BufferAttribute;
  const col = new Float32Array(kind.count * 3);
  const art = new THREE.Color('#9a2a33'), vein = new THREE.Color('#5a3a66');
  for (let i = 0; i < kind.count; i++) {
    const c = kind.getX(i) > 5.5 ? vein : art;
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export function getBrainGeometries(data: BrainData, patch?: PatchSpec): BrainGeometries {
  if (!geoCache) {
    geoCache = {
      hemiL: buildHemisphere(data.L, -1, patch),
      hemiR: buildHemisphere(data.R, 1),
      cerebellum: buildCerebellum(),
      stem: buildStem(),
      vessels: buildVessels(),
      patch: patchGeo,
    };
  }
  return geoCache;
}

export interface BrainActivity {
  uTime: { value: number };
  /** 0..1 aktivitas neural bercahaya (Take C) */
  uAct: { value: number };
  /** gelombang denyut: pusat (mm otak), radius, lebar */
  uPulseC: { value: THREE.Vector3 };
  uPulseR: { value: number };
  uPulseW: { value: number };
  /** 0..1 meredupkan permukaan (memberi panggung pada cahaya aktivitas) */
  uDim: { value: number };
  /** amplitudo korteks motorik area tangan: x = hemisfer −x (kanan anatomis, tangan kiri), y = hemisfer +x */
  uMotor: { value: THREE.Vector2 };
}

export function makeBrainActivity(): BrainActivity {
  return {
    uTime: { value: 0 },
    uAct: { value: 0 },
    uPulseC: { value: new THREE.Vector3(40, 10, 20) },
    uPulseR: { value: -1 },
    uPulseW: { value: 14 },
    uDim: { value: 0 },
    uMotor: { value: new THREE.Vector2(0, 0) },
  };
}

function cortexMaterial(act: BrainActivity, crown: string, sulcus: string, key: string) {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.48,
    metalness: 0,
    clearcoat: 0.55,
    clearcoatRoughness: 0.32,
    sheen: 0.35,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#ffd9cf'),
    side: THREE.DoubleSide,
  });
  const cCrown = new THREE.Color(crown), cSulc = new THREE.Color(sulcus);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, act, { uCrown: { value: cCrown }, uSulc: { value: cSulc } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aCav;\nvarying float vCav;\nvarying vec3 vObjP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCav = aCav;\nvObjP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying float vCav;\nvarying vec3 vObjP;\nuniform vec3 uCrown;\nuniform vec3 uSulc;\nuniform float uTime;\nuniform float uAct;\nuniform vec3 uPulseC;\nuniform float uPulseR;\nuniform float uPulseW;\nuniform float uDim;\nuniform vec2 uMotor;\n${GLSL_NOISE}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  float mott = 0.5 + 0.5 * fbm3(vObjP * 0.32);
  float fine = snoise(vObjP * 2.2);
  vec3 cort = mix(uCrown, uSulc, smoothstep(0.08, 0.95, vCav));
  cort *= 0.86 + 0.22 * mott + 0.04 * fine;
  cort *= 1.0 - 0.5 * smoothstep(0.35, 1.0, vCav);
  cort *= 1.0 - 0.72 * uDim;
  // kapiler pia halus: hanya muncul saat dekat (dipudarkan menurut ukuran piksel → tanpa aliasing di jauh)
  {
    float r1 = 1.0 - abs(snoise(vObjP * 2.6));
    float r2 = 1.0 - abs(snoise(vObjP * 7.5 + 3.1));
    float r3 = 1.0 - abs(snoise(vObjP * 21.0 + 7.7));
    float fw1 = fwidth(r1), fw2 = fwidth(r2), fw3 = fwidth(r3);
    float l1 = smoothstep(0.972, 0.99, r1) * (1.0 - smoothstep(0.015, 0.06, fw1));
    float l2 = smoothstep(0.978, 0.993, r2) * (1.0 - smoothstep(0.015, 0.06, fw2));
    float l3 = smoothstep(0.982, 0.995, r3) * (1.0 - smoothstep(0.015, 0.06, fw3));
    float cap = max(l1, max(l2 * 0.85, l3 * 0.7)) * (1.0 - smoothstep(0.2, 0.6, vCav));
    cort = mix(cort, vec3(0.62, 0.16, 0.16), cap * 0.5);
  }
  diffuseColor.rgb = cort;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
  if (uAct > 0.001) {
    float n1 = snoise(vObjP * 0.05 + vec3(0.0, uTime * 0.42, uTime * 0.17));
    float n2 = snoise(vObjP * 0.13 - vec3(uTime * 0.6, 0.0, uTime * 0.31));
    float patches = smoothstep(0.42, 0.95, n1) * (0.55 + 0.45 * smoothstep(-0.2, 0.8, n2));
    float crownW = 1.0 - 0.75 * smoothstep(0.2, 0.9, vCav);
    float ring = 0.0;
    if (uPulseR > 0.0) {
      float dd = distance(vObjP, uPulseC);
      ring = exp(-pow((dd - uPulseR) / uPulseW, 2.0)) * smoothstep(uPulseR + uPulseW * 2.0, 0.0, dd);
    }
    vec3 cy = vec3(0.62, 0.86, 1.0);
    totalEmissiveRadiance += cy * uAct * (patches * 1.6 * crownW + ring * 2.2 * (0.4 + 0.6 * crownW));
  }
  {
    // korteks motorik: girus presentral (di depan sulcus sentral), area tangan di lateral-tengah
    float hx = abs(vObjP.x) - ${HEMI_CX.toFixed(1)};
    float zc = -9.0 + 0.34 * (44.0 - vObjP.y) + 2.2 * sin(vObjP.y * 0.21);
    float dz = vObjP.z - zc;
    float band = smoothstep(0.5, 3.0, dz) * (1.0 - smoothstep(9.0, 13.0, dz));
    float hand = smoothstep(8.0, 18.0, vObjP.y) * (1.0 - smoothstep(34.0, 44.0, vObjP.y)) * smoothstep(5.0, 15.0, hx);
    float amp = vObjP.x < 0.0 ? uMotor.x : uMotor.y;
    float fl = smoothstep(0.35, 0.95, snoise(vObjP * 0.9 + vec3(0.0, uTime * 4.1, uTime * 2.3))) + 0.25 * smoothstep(0.2, 0.9, snoise(vObjP * 0.25 + vec3(uTime * 1.3)));
    float crown2 = 1.0 - 0.8 * smoothstep(0.25, 0.85, vCav);
    totalEmissiveRadiance += vec3(0.62, 0.86, 1.0) * amp * band * hand * fl * crown2 * 1.3;
  }
  if (!gl_FrontFacing) { diffuseColor.rgb = vec3(0.006, 0.009, 0.02); totalEmissiveRadiance = vec3(0.004, 0.007, 0.016); }`
      );
  };
  m.customProgramCacheKey = () => `np01cortex:${key}`;
  return m;
}

export interface BrainInstance {
  group: THREE.Group;
  act: BrainActivity;
  materials: THREE.Material[];
  /** posisi (mm, ruang otak) vertex dasar sulcus terdekat dari arah `dirLocal` (untuk bidikan kamera) */
  sulcusNear: (dirLocal: THREE.Vector3) => THREE.Vector3;
}

/** Satu instans otak (geometri berbagi cache). Satuan mm: skalakan `group` (mis. 0.0018 → dunia). */
/** Palet jaringan: 'living' (otak hidup, merah muda) atau 'preserved' (spesimen terfiksasi formalin, krem keabuan). */
export type BrainLook = 'living' | 'preserved';
export function buildBrainInstance(data: BrainData, key: string, patch?: PatchSpec, look: BrainLook = 'living'): BrainInstance {
  const geos = getBrainGeometries(data, patch);
  const act = makeBrainActivity();
  const P = look === 'preserved';
  const cortex = cortexMaterial(act, P ? '#b9a88d' : '#e2ab9b', P ? '#6f604c' : '#8c4448', key);
  const cereb = cortexMaterial(act, P ? '#ae9c82' : '#d9a092', P ? '#665846' : '#7d3c40', key + 'c');
  const stemM = cortexMaterial(act, P ? '#bfae96' : '#e3b8a6', P ? '#8d7c66' : '#b07a72', key + 's');
  const vessM = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35, ...(P ? { color: '#6a5a4c' } : {}) });
  if (P) for (const m of [cortex, cereb, stemM]) { m.sheenColor.set('#f2ead8'); m.clearcoat = 0.35; m.roughness = 0.55; }
  const group = new THREE.Group();
  group.name = `NP01_Brain_${key}`;
  const add = (g: THREE.BufferGeometry, m: THREE.Material, name: string) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);
    return mesh;
  };
  add(geos.hemiL, cortex, 'Hemisphere_L');
  add(geos.hemiR, cortex, 'Hemisphere_R');
  if (geos.patch) add(geos.patch, cortex, 'Cortex_HiResPatch');
  add(geos.cerebellum, cereb, 'Cerebellum');
  add(geos.stem, stemM, 'Brainstem');
  add(geos.vessels, vessM, 'Pial_Vessels');

  const sulcusNear = (dirLocal: THREE.Vector3) => {
    const g = dirLocal.x >= 0 ? geos.hemiR : geos.hemiL;
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    const c = g.getAttribute('aCav') as THREE.BufferAttribute;
    const dir = dirLocal.clone().normalize();
    let best = -1e9, bi = 0;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      v.fromBufferAttribute(p, i);
      const l = v.length();
      const align = v.dot(dir) / l;
      if (align < 0.97) continue;
      const score = l * 0.02 + c.getX(i) * 2 + align * 4;
      if (score > best) { best = score; bi = i; }
    }
    return v.fromBufferAttribute(p, bi).clone();
  };
  return { group, act, materials: [cortex, cereb, stemM, vessM], sulcusNear };
}
