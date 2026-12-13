/**
 * np01/lab/slideTissue.ts — Irisan jaringan korteks ber-pewarnaan Golgi di atas slide mikroskop (skala nyata).
 * Lokal: 1 unit = 10 µm, bidang irisan = xz, y = ketebalan (0..20 = 200 µm), pengamat dari +y (objektif).
 *
 * Neuron A (hero, sumber sinyal) & B (penerima) + neuron latar terwarnai jarang (Golgi ±1–5%).
 * A: soma piramidal, dendrit apikal + oblique + tuft, basal, duri; axon initial segment → axon bermielin
 *    (selubung + nodus Ranvier) → percabangan terminal dengan bouton; satu bouton bersinaps ke duri pada dendrit apikal B.
 * Material: uStain 1 = Golgi (siluet hitam di jaringan amber terang), 0 = visualisasi (biru gelap, sinyal biru-putih).
 */
import * as THREE from 'three';
import { TubeBatch, resample } from '../tubes';
import { mulberry32 } from '../brainShape';

export const SLIDE = {
  /** unit irisan → meter */
  unit: 1e-5,
  thickness: 20,
  radius: 800,
} as const;

/** titik-titik hero (lokal irisan) */
export const HERO2 = {
  somaA: new THREE.Vector3(0, 10, 0),
  somaB: new THREE.Vector3(40, 10, -50),
  /** duri penerima pada dendrit apikal B */
  spineBase: new THREE.Vector3(40 - 0.25, 10, -34),
  spineDir: new THREE.Vector3(-1, 0, 0),
  spineLen: 0.2,
  boutonR: 0.06,
  cleft: 0.002,
  get boutonC() {
    return this.spineBase.clone().addScaledVector(this.spineDir, this.spineLen + this.cleft + this.boutonR);
  },
};

/** jalur kasar axon A (lokal irisan) — juga dipakai kamera tracking */
export function axonACoarse() {
  return [
    HERO2.somaA.clone().add(new THREE.Vector3(0.15, 0, -0.9)),
    new THREE.Vector3(0.6, 10, -4), new THREE.Vector3(5, 10.6, -13), new THREE.Vector3(15, 9.4, -22),
    new THREE.Vector3(27, 10, -28.5), new THREE.Vector3(34.5, 10, -32.6), new THREE.Vector3(38.2, 10, -33.85), HERO2.boutonC.clone().add(new THREE.Vector3(-0.05, 0, 0)),
  ];
}

export interface SlideUniforms {
  uTime: { value: number };
  uStain: { value: number };
  /** waktu mulai penerimaan (dendrit A) */
  uRecv: { value: number };
  /** waktu potensial aksi A dimulai di axon hillock */
  uAP: { value: number };
  /** panjang jalur axon A sampai bouton hero (unit) — untuk berhenti di terminal */
  uAPLen: { value: number };
  /** waktu B menembak */
  uBFire: { value: number };
  /** sorotan per bagian (label anatomi): x dendrit, y soma, z axon, w terminal */
  uHi: { value: THREE.Vector4 };
}

export function makeSlideUniforms(): SlideUniforms {
  return {
    uTime: { value: 0 },
    uStain: { value: 1 },
    uRecv: { value: -100 },
    uAP: { value: -100 },
    uAPLen: { value: 60 },
    uBFire: { value: -100 },
    uHi: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
}

/** kind: 0 dendrit, 1 axon (tak bermielin / AIS), 2 soma, 3 duri, 4 bouton, 7 axon di bawah mielin; aId: 0 = A, 1 = B, ≥2 latar */
function slideNeuronMaterial(u: SlideUniforms, base: string) {
  const m = new THREE.MeshStandardMaterial({ color: base, roughness: 0.42 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aPath; attribute float aId; attribute float aKind;
uniform float uTime; uniform float uRecv; uniform float uAP; uniform float uAPLen; uniform float uBFire; uniform vec4 uHi;
varying float vGlow; varying float vHi; varying float vKind;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  float g = 0.0;
  bool isA = aId < 0.5, isB = aId > 0.5 && aId < 1.5;
  bool dend = aKind < 0.5 || (aKind > 2.5 && aKind < 3.5);
  bool soma = aKind > 1.5 && aKind < 2.5;
  bool axon = (aKind > 0.5 && aKind < 1.5) || aKind > 6.5 || (aKind > 3.5 && aKind < 4.5);
  if (isA) {
    float dr = uTime - uRecv;
    if (dend && dr > 0.0 && dr < 2.4) { float front = 26.0 - dr * 18.0; g += exp(-pow((aPath - front) / 2.2, 2.0)) * 0.9; }
    if (soma) { float ds = uTime - (uRecv + 1.35); g += ds > 0.0 ? 1.6 * exp(-ds * 2.2) : 0.0; }
    float da = uTime - uAP;
    if (axon && da > 0.0) {
      // conduksi saltatori: depan denyut melompat antar nodus (internode 7 unit)
      float front = min(da * 20.0, uAPLen + 0.5);
      float fq = floor(front / 7.0) * 7.0 + smoothstep(0.0, 1.0, fract(front / 7.0)) * 7.0;
      g += exp(-pow((aPath - fq) / 1.4, 2.0)) * 1.4 * (aKind > 6.5 ? 0.5 : 1.0);
      if (aKind > 3.5 && aKind < 4.5) g += smoothstep(uAPLen - 2.0, uAPLen, front) * exp(-max(0.0, da - uAPLen / 20.0) * 1.5) * 1.6;
    }
  }
  if (isB) {
    float db = uTime - uBFire;
    if (dend && db > -1.0 && db < 0.0) { float front = 18.0 * (-db); g += exp(-pow((aPath - front) / 2.0, 2.0)) * 0.8; }
    if (soma && db > 0.0) g += 1.6 * exp(-db * 2.0);
    if (axon && db > 0.0) g += exp(-pow((aPath - db * 20.0) / 1.4, 2.0)) * 1.3;
  }
  vGlow = g;
  vHi = isA ? (dend ? uHi.x : soma ? uHi.y : (aKind > 3.5 && aKind < 4.5) ? uHi.w : axon ? uHi.z : 0.0) : 0.0;
  vKind = aKind;
}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uStain;
varying float vGlow; varying float vHi; varying float vKind;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.014, 0.012), uStain);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    float fr = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.6);
    float viz = 1.0 - uStain;
    totalEmissiveRadiance += vec3(0.32, 0.55, 1.0) * fr * 0.3 * viz;
    totalEmissiveRadiance += vec3(0.74, 0.9, 1.0) * (vGlow * 2.6 + vHi * 0.55) * viz;
  }`);
  };
  m.customProgramCacheKey = () => 'np01slideNeuron';
  return m;
}

interface Ctx { tb: TubeBatch; rnd: () => number; step: number; radial: number; spines: Array<{ p: THREE.Vector3; n: THREE.Vector3; len: number; id: number; path: number }>; spineDensity: number }

/** jalan acak halus terbatas di bidang irisan (y dijaga di dalam ketebalan) */
function walkPlane(start: THREE.Vector3, dir: THREE.Vector3, len: number, wander: number, rnd: () => number) {
  const pts = [start.clone()];
  const d = dir.clone().normalize();
  const p = start.clone();
  const n = Math.max(2, Math.ceil(len));
  for (let i = 0; i < n; i++) {
    d.x += (rnd() - 0.5) * wander;
    d.z += (rnd() - 0.5) * wander;
    d.y += (rnd() - 0.5) * wander * 0.3 - (p.y - 10) * 0.02;
    d.normalize();
    p.addScaledVector(d, len / n);
    p.y = Math.min(SLIDE.thickness - 1.5, Math.max(1.5, p.y));
    pts.push(p.clone());
  }
  return pts;
}

function branch(c: Ctx, coarse: THREE.Vector3[], r0: number, r1: number, o: { id: number; kind: number; path0: number; spiny: boolean; beads?: boolean }) {
  const st = o.beads ? Math.min(c.step, 0.075) : c.step;
  const pts = resample(coarse, st);
  const n = pts.length;
  const radii = pts.map((_, i) => {
    let r = r0 + (r1 - r0) * (i / (n - 1));
    if (o.beads) r *= 1 + 1.4 * Math.pow(Math.max(0, Math.cos(((i * st) / 0.6) * Math.PI * 2)), 6);
    return r;
  });
  c.tb.addTube(pts, radii, { radial: c.radial, id: o.id, kind: o.kind, path0: o.path0, capEnd: true });
  if (o.spiny && c.spineDensity > 0) {
    let acc = 0;
    for (let i = 1; i < n; i++) {
      acc += pts[i].distanceTo(pts[i - 1]) * c.spineDensity;
      while (acc >= 1) {
        acc -= 1;
        const p = pts[i - 1].clone().lerp(pts[i], c.rnd());
        const tan = pts[i].clone().sub(pts[i - 1]).normalize();
        const nn = new THREE.Vector3(c.rnd() - 0.5, c.rnd() - 0.5, c.rnd() - 0.5).addScaledVector(tan, -0).normalize();
        nn.addScaledVector(tan, -nn.dot(tan)).normalize();
        c.spines.push({ p: p.addScaledVector(nn, radii[i] * 0.85), n: nn, len: 0.12 + c.rnd() * 0.08, id: o.id, path: o.path0 + i * c.step });
      }
    }
  }
  return pts;
}

function somaGeo(up: THREE.Vector3, at: THREE.Vector3, r: number) {
  const g = new THREE.SphereGeometry(1, 28, 20);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y > 0) { const k = 1 - 0.6 * y; x *= k; z *= k; y *= 1.7; } else { y *= 0.78; }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up.clone().normalize());
  return { g, m: new THREE.Matrix4().compose(at, q, new THREE.Vector3(r, r, r)) };
}

/** neuron piramidal di bidang irisan; mengembalikan titik ujung batang apikal */
function pyramidal(c: Ctx, id: number, soma: THREE.Vector3, up: THREE.Vector3, size: number, axon: boolean) {
  const rnd = c.rnd;
  const s = somaGeo(up, soma, 0.9 * size);
  c.tb.addMesh(s.g, s.m, { path: 0, id, kind: 2 });
  const apex = soma.clone().addScaledVector(up, 1.5 * size);
  const trunk = walkPlane(apex, up, 36 * size, 0.08, rnd);
  const tp = branch(c, trunk, 0.28 * size, 0.1, { id, kind: 0, path0: 1, spiny: true });
  const side = new THREE.Vector3(up.z, 0, -up.x).normalize();
  for (let sOff = 4; sOff < 30 * size; sOff += 4 + rnd() * 3) {
    const i = Math.min(tp.length - 1, Math.floor(sOff / c.step));
    const sgn = rnd() < 0.5 ? 1 : -1;
    const d = side.clone().multiplyScalar(sgn).addScaledVector(up, 0.5).normalize();
    branch(c, walkPlane(tp[i], d, 5 + rnd() * 7, 0.25, rnd), 0.12, 0.045, { id, kind: 0, path0: 1 + sOff, spiny: true });
  }
  const top = tp[tp.length - 1];
  for (let k = 0; k < 4; k++) {
    const d = side.clone().multiplyScalar(rnd() * 2 - 1).addScaledVector(up, 0.7).normalize();
    branch(c, walkPlane(top, d, 6 + rnd() * 6, 0.3, rnd), 0.09, 0.04, { id, kind: 0, path0: 1 + 36 * size, spiny: true });
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + rnd();
    const d = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, -0.35 + Math.sin(a) * 0.6).normalize();
    const b0 = walkPlane(soma.clone().addScaledVector(d, 0.8 * size), d, 7 * size, 0.2, rnd);
    const bp = branch(c, b0, 0.16 * size, 0.07, { id, kind: 0, path0: 1, spiny: true });
    for (let q = 0; q < 2; q++) {
      const d2 = d.clone().addScaledVector(side, (q ? 1 : -1) * 0.6).normalize();
      branch(c, walkPlane(bp[bp.length - 1], d2, 6 * size, 0.25, rnd), 0.07, 0.035, { id, kind: 0, path0: 1 + 7 * size, spiny: true });
    }
  }
  if (axon) {
    const down = up.clone().negate();
    const ax = walkPlane(soma.clone().addScaledVector(down, 0.9 * size), down, 24 * size, 0.06, rnd);
    branch(c, ax, 0.07, 0.05, { id, kind: 1, path0: 0, spiny: false });
    for (const at of [6, 13, 19]) {
      const i = Math.min(ax.length - 1, Math.floor(at));
      branch(c, walkPlane(ax[i], side.clone().multiplyScalar(rnd() < 0.5 ? 1 : -1), 10 + rnd() * 10, 0.2, rnd), 0.05, 0.045, { id, kind: 1, path0: at, spiny: false, beads: false });
    }
  }
  return top;
}

export interface SlideBuild {
  group: THREE.Group;
  uniforms: SlideUniforms;
  /** grup sinaps hero (lokal irisan) untuk menempelkan rakitan nano */
  heroSite: THREE.Group;
  /** panjang jalur axon A ke bouton hero */
  apLen: number;
  /** titik-titik label (lokal irisan) */
  labels: Record<'dendrite' | 'soma' | 'axon' | 'terminal', THREE.Vector3>;
  backlight: THREE.MeshBasicMaterial;
  medium: THREE.MeshBasicMaterial;
  /** selubung jaringan (sisi dalam, warna = kabut) */
  envelope: THREE.Mesh;
  myelin: THREE.MeshPhysicalMaterial;
  /** bouton A & duri B hero (disembunyikan saat skala nano) */
  heroMeshes: THREE.Mesh[];
  dispose: () => void;
}

export function buildSlideTissue(): SlideBuild {
  const group = new THREE.Group();
  group.name = 'NP01_GolgiSection';
  const rnd = mulberry32(911);
  const tbA = new TubeBatch(), tbB = new TubeBatch(), tbBg = new TubeBatch(), tbMy = new TubeBatch();
  const spines: Ctx['spines'] = [];
  const cA: Ctx = { tb: tbA, rnd, step: 0.16, radial: 14, spines, spineDensity: 5 };
  const cB: Ctx = { tb: tbB, rnd, step: 0.18, radial: 12, spines, spineDensity: 4 };
  const cBg: Ctx = { tb: tbBg, rnd, step: 0.32, radial: 9, spines, spineDensity: 1.5 };

  // ── neuron A ──
  const upA = new THREE.Vector3(-0.15, 0, 1).normalize();
  pyramidal(cA, 0, HERO2.somaA, upA, 1, false);
  // axon A: AIS → mielin bersegmen (nodus Ranvier) → percabangan terminal → bouton hero
  const axPts = resample(axonACoarse(), 0.12);
  const axLenTotal = axPts.reduce((a, p, i) => (i ? a + p.distanceTo(axPts[i - 1]) : 0), 0);
  // axon di bawah mielin (kind 7) dan AIS (kind 1)
  tbA.addTube(axPts, axPts.map((_, i) => (i * 0.12 < 3 ? 0.085 - (i * 0.12) * 0.008 : 0.06)), { radial: 12, id: 0, kind: 7, path0: 0, capEnd: false });
  // selubung mielin: segmen 6.2 unit, celah nodus 0.8 unit, mulai setelah AIS (3 unit)
  {
    let acc = 0;
    const cum: number[] = [0];
    for (let i = 1; i < axPts.length; i++) cum.push((acc += axPts[i].distanceTo(axPts[i - 1])));
    for (let s0 = 3.4; s0 + 6.2 < axLenTotal - 3; s0 += 7.0) {
      const seg = axPts.filter((_, i) => cum[i] >= s0 && cum[i] <= s0 + 6.2);
      if (seg.length < 3) continue;
      const n = seg.length;
      tbMy.addTube(seg, seg.map((_, i) => { const t = i / (n - 1); return 0.06 + 0.11 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.35); }), { radial: 18, id: 0, kind: 8, path0: s0, capEnd: false });
    }
  }
  // bouton hero (terminal) + dua cabang terminal lain dengan bouton
  const bouton = new THREE.SphereGeometry(1, 28, 20);
  // bouton hero dibuat mesh terpisah (disembunyikan saat rakitan nano tampil)
  const heroBoutonTb = new TubeBatch();
  heroBoutonTb.addMesh(new THREE.SphereGeometry(1, 40, 30), new THREE.Matrix4().compose(HERO2.boutonC, new THREE.Quaternion(), new THREE.Vector3(HERO2.boutonR, HERO2.boutonR, HERO2.boutonR)), { path: axLenTotal + 0.9, id: 0, kind: 4 });
  for (const end of [new THREE.Vector3(33, 11.5, -39), new THREE.Vector3(31, 8.5, -27)]) {
    const j = axPts.length - 30;
    const br = resample([axPts[j], axPts[j].clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.4, 0)), end], 0.12);
    tbA.addTube(br, br.map(() => 0.04), { radial: 10, id: 0, kind: 1, path0: (j * axLenTotal) / axPts.length, capEnd: false });
    tbA.addMesh(bouton, new THREE.Matrix4().compose(end, new THREE.Quaternion(), new THREE.Vector3(0.07, 0.06, 0.065)), { path: axLenTotal, id: 0, kind: 4 });
  }

  // ── neuron B (dendrit apikal lurus melewati situs hero) ──
  {
    const s = somaGeo(new THREE.Vector3(0, 0, 1), HERO2.somaB, 0.9);
    tbB.addMesh(s.g, s.m, { path: 0, id: 1, kind: 2 });
    const ap = resample([HERO2.somaB.clone().add(new THREE.Vector3(0, 0, 1.5)), new THREE.Vector3(40, 10, -34), new THREE.Vector3(39.5, 10.2, -10)], 0.18);
    tbB.addTube(ap, ap.map((_, i) => 0.27 - 0.17 * (i / (ap.length - 1))), { radial: 14, id: 1, kind: 0, path0: 1, capEnd: true });
    const rB = mulberry32(77);
    const cB2: Ctx = { ...cB, rnd: rB };
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const d = new THREE.Vector3(Math.cos(a), 0, -0.4 + Math.sin(a) * 0.6).normalize();
      branch(cB2, walkPlane(HERO2.somaB.clone().addScaledVector(d, 0.8), d, 11, 0.25, rB), 0.15, 0.05, { id: 1, kind: 0, path0: 1, spiny: true });
    }
    for (let z = -44; z < -14; z += 5) {
      if (Math.abs(z + 34) < 2.5) continue;
      const sg = rB() < 0.5 ? 1 : -1;
      branch(cB2, walkPlane(new THREE.Vector3(40 - (z + 34) * 0.02, 10, z), new THREE.Vector3(sg, 0, 0.5), 7, 0.25, rB), 0.1, 0.04, { id: 1, kind: 0, path0: 1 + (z + 48), spiny: true });
    }
    const axB = walkPlane(HERO2.somaB.clone().add(new THREE.Vector3(0, 0, -0.9)), new THREE.Vector3(0.2, 0, -1), 26, 0.08, rB);
    branch(cB2, axB, 0.07, 0.05, { id: 1, kind: 1, path0: 0, spiny: false });
  }
  // ── neuron latar (Golgi jarang) ──
  const bg: Array<[number, number, number, number, number, number]> = [
    [-28, 6, 18, 0.2, 1, 0.9], [-46, 14, -22, -0.3, 1, 1.0], [62, 7, 6, 0.1, 1, 0.85], [18, 15, 34, -0.2, 1, 0.8],
    [-14, 4, -46, 0.3, 1, 0.9], [74, 13, -40, -0.1, 1, 1.0], [-62, 9, 42, 0.2, 1, 0.8],
  ];
  bg.forEach(([x, y, z, ux, uz, s], k) => pyramidal(cBg, 2 + k, new THREE.Vector3(x, y, z), new THREE.Vector3(ux, 0, uz), s, true));

  // ── mesh ──
  const uniforms = makeSlideUniforms();
  uniforms.uAPLen.value = axLenTotal;
  const matA = slideNeuronMaterial(uniforms, '#1d3a73');
  const mA = new THREE.Mesh(tbA.build(), matA);
  mA.name = 'Golgi_NeuronA';
  const mB = new THREE.Mesh(tbB.build(), matA);
  mB.name = 'Golgi_NeuronB';
  const mBg = new THREE.Mesh(tbBg.build(), matA);
  mBg.name = 'Golgi_BackgroundNeurons';
  group.add(mA, mB, mBg);
  const heroBouton = new THREE.Mesh(heroBoutonTb.build(), matA);
  heroBouton.name = 'Golgi_HeroBoutonA';
  group.add(heroBouton);
  // mielin: tak terwarnai Golgi (transparan saat stain), mengkilap putih-biru saat visualisasi
  const myelinMat = new THREE.MeshPhysicalMaterial({ color: '#cfdcf0', roughness: 0.3, clearcoat: 0.6, transparent: true, opacity: 0, envMapIntensity: 0.3 });
  const mMy = new THREE.Mesh(tbMy.build(), myelinMat);
  mMy.name = 'Golgi_MyelinSheaths';
  group.add(mMy);
  // duri (instanced)
  const sg = new THREE.CylinderGeometry(0.11, 0.16, 0.62, 10, 2, true).translate(0, 0.31, 0);
  const sh = new THREE.IcosahedronGeometry(0.27, 2).scale(1, 0.82, 1).translate(0, 0.8, 0);
  const spineGeo = new THREE.BufferGeometry();
  {
    const a = sg.toNonIndexed(), b = sh.toNonIndexed();
    a.computeVertexNormals(); b.computeVertexNormals();
    spineGeo.setAttribute('position', new THREE.Float32BufferAttribute([...(a.getAttribute('position').array as Float32Array), ...(b.getAttribute('position').array as Float32Array)], 3));
    spineGeo.setAttribute('normal', new THREE.Float32BufferAttribute([...(a.getAttribute('normal').array as Float32Array), ...(b.getAttribute('normal').array as Float32Array)], 3));
  }
  const inst = new THREE.InstancedMesh(spineGeo, matA, spines.length);
  const aId = new Float32Array(spines.length), aPath = new Float32Array(spines.length), aKind = new Float32Array(spines.length).fill(3);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), yA = new THREE.Vector3(0, 1, 0);
  spines.forEach((s, i) => {
    q.setFromUnitVectors(yA, s.n);
    m4.compose(s.p, q, new THREE.Vector3(s.len * 0.55, s.len, s.len * 0.55));
    inst.setMatrixAt(i, m4);
    aId[i] = s.id;
    aPath[i] = s.path;
  });
  spineGeo.setAttribute('aId', new THREE.InstancedBufferAttribute(aId, 1));
  spineGeo.setAttribute('aPath', new THREE.InstancedBufferAttribute(aPath, 1));
  spineGeo.setAttribute('aKind', new THREE.InstancedBufferAttribute(aKind, 1));
  inst.frustumCulled = false;
  inst.name = 'Golgi_Spines';
  group.add(inst);

  // ── medium irisan (amber Golgi) + cahaya iluminator dari bawah ──
  // medium & cahaya latar unlit (tak memantulkan lampu lab)
  const medium = new THREE.MeshBasicMaterial({ color: '#d79a4a', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
  // satu lapis permukaan atas irisan (volume di dalamnya diwakili kabut) — menghindari tumpukan tutup transparan
  const slab = new THREE.CircleGeometry(SLIDE.radius, 128).rotateX(-Math.PI / 2).translate(0, SLIDE.thickness, 0);
  const slabMesh = new THREE.Mesh(slab, medium);
  slabMesh.name = 'Golgi_SectionMedium';
  slabMesh.renderOrder = 5;
  group.add(slabMesh);
  const backlight = new THREE.MeshBasicMaterial({ color: '#f0b060', side: THREE.DoubleSide });
  const bl = new THREE.Mesh(new THREE.CircleGeometry(SLIDE.radius * 1.05, 96).rotateX(-Math.PI / 2).translate(0, -0.6, 0), backlight);
  bl.name = 'Golgi_Backlight';
  group.add(bl);

  // selubung jaringan: menutup dunia luar saat kamera berada di dalam irisan
  const envelope = new THREE.Mesh(new THREE.SphereGeometry(420, 48, 32), new THREE.MeshBasicMaterial({ color: '#c98a3e', side: THREE.BackSide, fog: false }));
  envelope.position.set(18, 10, -22);
  envelope.name = 'Golgi_TissueEnvelope';
  envelope.visible = false;
  group.add(envelope);

  // situs hero untuk rakitan nano: berpusat di celah sinaps, +x = arah dari duri ke bouton
  const heroSite = new THREE.Group();
  heroSite.name = 'Golgi_HeroSynapseSite';
  heroSite.position.copy(HERO2.spineBase.clone().addScaledVector(HERO2.spineDir, HERO2.spineLen + HERO2.cleft / 2));
  heroSite.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), HERO2.spineDir.clone().negate());
  group.add(heroSite);
  const heroMeshes: THREE.Mesh[] = [heroBouton];
  // duri hero (penerima) — mesh tersendiri agar ukuran & warnanya pas dengan rakitan nano
  {
    const neck = new THREE.CylinderGeometry(0.016, 0.02, HERO2.spineLen - 0.09, 18).translate(0, (HERO2.spineLen - 0.09) / 2, 0);
    const head = new THREE.SphereGeometry(0.05, 32, 24).scale(1.08, 0.9, 1.08).translate(0, HERO2.spineLen - 0.045, 0);
    const spineHero = new THREE.Mesh(new THREE.BufferGeometry(), matA);
    const merged = [neck.toNonIndexed(), head.toNonIndexed()];
    const pos: number[] = [], nor: number[] = [];
    for (const g of merged) { g.computeVertexNormals(); pos.push(...(g.getAttribute('position').array as Float32Array)); nor.push(...(g.getAttribute('normal').array as Float32Array)); }
    const cnt = pos.length / 3;
    spineHero.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    spineHero.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    spineHero.geometry.setAttribute('aId', new THREE.Float32BufferAttribute(new Float32Array(cnt).fill(1), 1));
    spineHero.geometry.setAttribute('aPath', new THREE.Float32BufferAttribute(new Float32Array(cnt).fill(14), 1));
    spineHero.geometry.setAttribute('aKind', new THREE.Float32BufferAttribute(new Float32Array(cnt).fill(3), 1));
    spineHero.position.copy(HERO2.spineBase);
    spineHero.quaternion.setFromUnitVectors(yA, HERO2.spineDir);
    spineHero.name = 'Golgi_HeroSpineB';
    group.add(spineHero);
    heroMeshes.push(spineHero);
  }

  return {
    group,
    uniforms,
    heroSite,
    apLen: axLenTotal,
    labels: {
      dendrite: HERO2.somaA.clone().add(new THREE.Vector3(-1.5, 0, 14)),
      soma: HERO2.somaA.clone(),
      axon: new THREE.Vector3(10, 10, -18),
      terminal: HERO2.boutonC.clone(),
    },
    backlight,
    medium,
    myelin: myelinMat,
    envelope,
    heroMeshes,
    dispose: () => {
      group.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
      matA.dispose(); myelinMat.dispose(); medium.dispose(); backlight.dispose();
    },
  };
}
