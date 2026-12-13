/**
 * np01/neurons.ts — Kolom korteks mikro (1 unit dunia = 10 µm) dengan neuron prosedural yang anatomis.
 *
 * Neuron piramidal (L5 & L2/3): soma berbentuk piramida/tetes, dendrit apikal naik ke pia (oblique + tuft),
 * 5–7 dendrit basal bercabang, axon turun dari pangkal soma (axon hillock) dengan kolateral horizontal bermanik
 * (varicosity = bouton en passant). Duri dendrit (mushroom / thin / stubby) di semua dendrit berduri.
 * Interneuron (basket): soma bulat, dendrit tanpa duri, arbor axon lokal padat.
 * Serat aferen: tiga axon masuk dari samping (input). Pembuluh: arteriol penembus + kapiler dari pia.
 *
 * Aktivitas: tekstur spike (kolom = id neuron, baris 0–7 = waktu spike, baris 8 = tint jalur).
 *   axon   → denyut listrik berjalan KELUAR dari soma (sepanjang aPath)
 *   dendrit/duri → gelombang integrasi berjalan MASUK ke soma sebelum spike
 *   soma   → kilatan saat spike
 * Kecepatan visual diperlambat (time-lapse) agar terbaca; arah selalu benar.
 */
import * as THREE from 'three';
import { TubeBatch, resample } from './tubes';
import { mulberry32 } from './brainShape';
import { S01 } from './timeline';

/** Titik asal dunia mikro (jauh dari kepala di 0,0,0). */
export const MICRO_ORIGIN = new THREE.Vector3(0, 0, 400);
/** unit dunia per µm */
export const UM = 0.1;
/** kecepatan visual potensial aksi (unit/s) & integrasi dendrit */
export const V_AXON = 18;
export const SPIKE_SLOTS = 8;

type Tier = 0 | 1 | 2;
export interface NeuronInfo {
  id: number;
  type: 'pyr5' | 'pyr23' | 'inter' | 'aff';
  tier: Tier;
  soma: THREE.Vector3;
  up: THREE.Vector3;
  spikes: number[];
  /** titik-titik axon (lokal mikro) untuk pencarian target */
  axonPts: THREE.Vector3[];
}

export interface HeroSites {
  /** titik dendrit hero (lokal mikro) di s = 0..12 */
  dendrite: THREE.Vector3[];
  /** jarak jalur (dari soma H) di titik awal cabang hero */
  branchPath0: number;
  /** posisi & arah normal duri/bouton untuk 3 situs */
  sites: Array<{ s: number; base: THREE.Vector3; dir: THREE.Vector3; bouton: THREE.Vector3; pathAtSite: number }>;
  /** jarak jalur axon presinaptik di tiap bouton (P untuk situs 0,1 · Q untuk situs 2) */
  boutonPath: number[];
  P: number;
  Q: number;
  H: number;
  /** cabang (id) pada neuron H yang dilalui sinyal situs → soma */
  heroBranches: [number, number];
  dendR: number;
}

export interface MicroBuild {
  group: THREE.Group;
  neurons: NeuronInfo[];
  hero: HeroSites;
  spikeTex: THREE.DataTexture;
  material: THREE.MeshStandardMaterial;
  uniforms: NeuronUniforms;
  /** dipanggil tiap frame */
  update: (t: number) => void;
  dispose: () => void;
}

export interface NeuronUniforms {
  uTime: { value: number };
  uSpk: { value: THREE.DataTexture };
  uSpkW: { value: number };
  uEvt: { value: THREE.Vector4[] };
  uEvtBr: { value: THREE.Vector4[] };
  uGlowGain: { value: number };
}

/* ──────────────────────────── geometri ──────────────────────────── */

interface Ctx {
  tb: TubeBatch;
  rnd: () => number;
  step: number;
  radial: number;
  spineDensity: number;
  spines: SpineRec[];
  branchCounter: number;
}
interface SpineRec {
  p: THREE.Vector3;
  n: THREE.Vector3;
  len: number;
  thick: number;
  id: number;
  path: number;
  branch: number;
}

const tmpV = new THREE.Vector3();
function randUnit(rnd: () => number, out = new THREE.Vector3()) {
  const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
  return out.set(s * Math.cos(a), u, s * Math.sin(a));
}
function perpTo(v: THREE.Vector3, rnd: () => number) {
  const r = randUnit(rnd);
  return r.addScaledVector(v, -r.dot(v)).normalize();
}

/** jalan acak halus: titik-titik kasar tiap ~1 unit */
function walk(start: THREE.Vector3, dir: THREE.Vector3, len: number, wander: number, rnd: () => number, bias?: THREE.Vector3, biasW = 0) {
  const pts = [start.clone()];
  const d = dir.clone().normalize();
  const p = start.clone();
  const seg = 1.0;
  const n = Math.max(2, Math.ceil(len / seg));
  for (let i = 0; i < n; i++) {
    d.addScaledVector(randUnit(rnd, tmpV), wander);
    if (bias) d.lerp(bias, biasW);
    d.normalize();
    p.addScaledVector(d, len / n);
    pts.push(p.clone());
  }
  return pts;
}

function addBranch(
  c: Ctx,
  coarse: THREE.Vector3[],
  r0: number,
  r1: number,
  o: { id: number; kind: number; path0: number; spiny: boolean; beads?: boolean; branch?: number; capEnd?: boolean }
) {
  const pts = resample(coarse, c.step);
  const n = pts.length;
  const radii = pts.map((_, i) => {
    const t = i / (n - 1);
    let r = r0 + (r1 - r0) * t;
    if (o.beads) {
      // varicosity tiap ±0.55 unit (5.5 µm)
      const s = (i * c.step) / 0.55;
      const b = Math.pow(Math.max(0, Math.cos(s * Math.PI * 2)), 18);
      r *= 1 + 1.6 * b;
    }
    return r;
  });
  const branch = o.branch ?? ++c.branchCounter;
  c.tb.addTube(pts, radii, { radial: c.radial, id: o.id, kind: o.kind, path0: o.path0, branch, capEnd: o.capEnd ?? true });
  if (o.spiny && c.spineDensity > 0) {
    let acc = 0;
    for (let i = 1; i < n; i++) {
      const segLen = pts[i].distanceTo(pts[i - 1]);
      acc += segLen * c.spineDensity;
      const along = o.path0 + (i * c.step);
      if (along < o.path0 + 0.6 && o.path0 < 2.5) continue; // pangkal dekat soma tanpa duri
      while (acc >= 1) {
        acc -= 1;
        const f = c.rnd();
        const p = pts[i - 1].clone().lerp(pts[i], f);
        const tan = tmpV.subVectors(pts[i], pts[i - 1]).normalize().clone();
        const nn = perpTo(tan, c.rnd).addScaledVector(tan, 0.25).normalize();
        const r = radii[i];
        const typ = c.rnd();
        const len = typ < 0.6 ? 0.13 + c.rnd() * 0.06 : typ < 0.85 ? 0.17 + c.rnd() * 0.07 : 0.07 + c.rnd() * 0.03;
        const thick = typ < 0.6 ? 1 : typ < 0.85 ? 0.7 : 1.15;
        c.spines.push({ p: p.addScaledVector(nn, r * 0.85), n: nn, len, thick, id: o.id, path: along, branch });
      }
    }
  }
  return pts;
}

function somaGeometry(radial: number, pyramidal: boolean) {
  const g = new THREE.SphereGeometry(1, Math.max(12, radial * 2), Math.max(9, radial + 3));
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (pyramidal) {
      if (y > 0) {
        const k = 1 - 0.62 * y;
        x *= k;
        z *= k;
        y *= 1.75;
      } else {
        y *= 0.78;
        const k = 1 + 0.08 * Math.sin(Math.atan2(z, x) * 3) * (-y);
        x *= k;
        z *= k;
      }
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function orientMatrix(pos: THREE.Vector3, up: THREE.Vector3, scale: number) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up.clone().normalize());
  return new THREE.Matrix4().compose(pos, q, new THREE.Vector3(scale, scale, scale));
}

/** Neuron piramidal. Mengembalikan titik axon. `heroBranch` → cabang oblique khusus (neuron H). */
function pyramidal(c: Ctx, info: NeuronInfo, hero?: { skipS: number }): THREE.Vector3[] {
  const { soma, up, id } = info;
  const rnd = c.rnd;
  const isL5 = info.type === 'pyr5';
  const somaR = isL5 ? 0.95 : 0.72;
  c.tb.addMesh(somaGeometry(c.radial, true), orientMatrix(soma, up, somaR), { path: 0, id, kind: 2, branch: 0 });

  // ── dendrit apikal ──
  const apexStart = soma.clone().addScaledVector(up, somaR * 1.6);
  const piaY = 52;
  const La = Math.max(4, piaY - 3 - apexStart.y + (rnd() - 0.5) * 3);
  const trunk = walk(apexStart, up, La, hero ? 0 : 0.06, rnd, up, hero ? 1 : 0.15);
  const trunkBranch = ++c.branchCounter;
  const r0 = isL5 ? 0.3 : 0.22;
  const tp = addBranch(c, trunk, r0, 0.1, { id, kind: 0, path0: somaR, spiny: true, branch: trunkBranch });
  const trunkLen = (tp.length - 1) * c.step;
  // oblique
  let s = 3 + rnd() * 2;
  while (s < trunkLen * 0.78) {
    const i = Math.min(tp.length - 1, Math.floor(s / c.step));
    const origin = tp[i];
    if (hero && Math.abs(s - hero.skipS) < 2.6) {
      // ruang untuk cabang hero eksplisit (dibangun oleh pemanggil)
    } else {
      const dir = perpTo(up, rnd).addScaledVector(up, 0.35 + rnd() * 0.35).normalize();
      const L = 5 + rnd() * 7;
      const br = walk(origin, dir, L, 0.18, rnd);
      const rr = (r0 + (0.1 - r0) * (s / trunkLen)) * 0.5;
      const bp = addBranch(c, br, rr, 0.045, { id, kind: 0, path0: somaR + s, spiny: true });
      if (rnd() < 0.45) {
        const j = Math.floor(bp.length * 0.6);
        const d2 = perpTo(dir, rnd).lerp(dir, 0.5).normalize();
        addBranch(c, walk(bp[j], d2, L * 0.45, 0.2, rnd), rr * 0.7, 0.04, { id, kind: 0, path0: somaR + s + j * c.step, spiny: true });
      }
    }
    s += 3.2 + rnd() * 3.2;
  }
  // tuft
  const top = tp[tp.length - 1];
  const nt = 3 + Math.floor(rnd() * 3);
  for (let k = 0; k < nt; k++) {
    const dir = randUnit(rnd).addScaledVector(up, 0.45).normalize();
    const L = 5 + rnd() * 4;
    const br = walk(top, dir, L, 0.22, rnd);
    const bp = addBranch(c, br, 0.09, 0.04, { id, kind: 0, path0: somaR + trunkLen, spiny: true });
    const j = Math.floor(bp.length * 0.55);
    addBranch(c, walk(bp[j], perpTo(dir, rnd).lerp(dir, 0.4), L * 0.5, 0.25, rnd), 0.06, 0.035, { id, kind: 0, path0: somaR + trunkLen + j * c.step, spiny: true });
  }
  // ── dendrit basal ──
  const nb = 5 + Math.floor(rnd() * 3);
  for (let k = 0; k < nb; k++) {
    const a = (k / nb) * Math.PI * 2 + rnd() * 0.6;
    const side = perpTo(up, rnd);
    const side2 = new THREE.Vector3().crossVectors(up, side);
    const dir = side.multiplyScalar(Math.cos(a)).addScaledVector(side2, Math.sin(a)).addScaledVector(up, -(0.15 + rnd() * 0.45)).normalize();
    const start = soma.clone().addScaledVector(dir, somaR * 0.8).addScaledVector(up, -somaR * 0.25);
    const L = 8 + rnd() * 7;
    const br = walk(start, dir, L * 0.45, 0.16, rnd);
    const bp = addBranch(c, br, isL5 ? 0.17 : 0.13, 0.08, { id, kind: 0, path0: somaR, spiny: true, capEnd: false });
    const end = bp[bp.length - 1];
    for (let q = 0; q < 2; q++) {
      const d2 = perpTo(dir, rnd).lerp(dir, 0.6).normalize();
      addBranch(c, walk(end, d2, L * (0.45 + rnd() * 0.25), 0.2, rnd), 0.075, 0.04, { id, kind: 0, path0: somaR + L * 0.45, spiny: true });
    }
  }
  // ── axon (turun dari axon hillock) ──
  const down = up.clone().negate();
  const aStart = soma.clone().addScaledVector(down, somaR * 0.8);
  const La2 = 22 + rnd() * 14;
  const ax = walk(aStart, down, La2, 0.05, rnd, down, 0.1);
  const axp = addBranch(c, ax, 0.075, 0.055, { id, kind: 1, path0: 0, spiny: false });
  const axonPts = [...axp];
  for (const at of [2.5, 6, 10, 14, 18, 22]) {
    if (at > La2 - 1) break;
    const i = Math.floor(at / c.step);
    const dir = perpTo(down, rnd).addScaledVector(down, rnd() * 0.3 - 0.15).normalize();
    const col = walk(axp[i], dir, 14 + rnd() * 16, 0.12, rnd);
    const cp = addBranch(c, col, 0.05, 0.045, { id, kind: 1, path0: at, spiny: false, beads: true });
    axonPts.push(...cp);
  }
  return axonPts;
}

function interneuron(c: Ctx, info: NeuronInfo): THREE.Vector3[] {
  const { soma, id } = info;
  const rnd = c.rnd;
  c.tb.addMesh(somaGeometry(c.radial, false), orientMatrix(soma, info.up, 0.62), { path: 0, id, kind: 2, branch: 0 });
  const nd = 6 + Math.floor(rnd() * 3);
  for (let k = 0; k < nd; k++) {
    const dir = randUnit(rnd);
    const start = soma.clone().addScaledVector(dir, 0.55);
    const L = 6 + rnd() * 6;
    const bp = addBranch(c, walk(start, dir, L * 0.5, 0.25, rnd), 0.12, 0.07, { id, kind: 0, path0: 0.6, spiny: false, capEnd: false });
    const end = bp[bp.length - 1];
    for (let q = 0; q < 2; q++) addBranch(c, walk(end, perpTo(dir, rnd).lerp(dir, 0.5), L * 0.5, 0.3, rnd), 0.06, 0.035, { id, kind: 0, path0: 0.6 + L * 0.5, spiny: false });
  }
  const pts: THREE.Vector3[] = [];
  const aStart = soma.clone().add(new THREE.Vector3(0, -0.6, 0));
  const main = addBranch(c, walk(aStart, new THREE.Vector3(0, -1, 0), 6, 0.3, rnd), 0.05, 0.045, { id, kind: 1, path0: 0, spiny: false, beads: true });
  pts.push(...main);
  for (let k = 0; k < 7; k++) {
    const i = Math.floor(rnd() * (main.length - 1));
    const cp = addBranch(c, walk(main[i], randUnit(rnd), 4 + rnd() * 6, 0.35, rnd), 0.04, 0.035, { id, kind: 1, path0: i * c.step, spiny: false, beads: true });
    pts.push(...cp);
  }
  return pts;
}

function spineGeometry() {
  // satuan: panjang 1 sepanjang +y. leher meruncing + kepala ellipsoid.
  const neck = new THREE.CylinderGeometry(0.11, 0.16, 0.62, 10, 2, true);
  neck.translate(0, 0.31, 0);
  const head = new THREE.IcosahedronGeometry(0.27, 2);
  head.scale(1, 0.82, 1);
  head.translate(0, 0.8, 0);
  const gs = [neck, head].map((g) => (g.index ? g.toNonIndexed() : g));
  const pos: number[] = [], nor: number[] = [];
  for (const g of gs) {
    g.computeVertexNormals();
    pos.push(...(g.getAttribute('position').array as Float32Array));
    nor.push(...(g.getAttribute('normal').array as Float32Array));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

/* ──────────────────────────── material & shader ──────────────────────────── */

export function makeNeuronMaterial(u: NeuronUniforms) {
  const m = new THREE.MeshStandardMaterial({ color: '#1d3a73', roughness: 0.42, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aPath; attribute float aId; attribute float aKind; attribute float aBranch;
uniform sampler2D uSpk; uniform float uSpkW; uniform float uTime;
uniform vec4 uEvt[6]; uniform vec4 uEvtBr[6];
varying float vGlow; varying float vTint; varying float vKind;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  float u = (aId + 0.5) / uSpkW;
  float g = 0.0;
  for (int i = 0; i < ${SPIKE_SLOTS}; i++) {
    float ts = texture2D(uSpk, vec2(u, (float(i) + 0.5) / ${SPIKE_SLOTS + 1}.0)).r;
    if (ts < -50.0) continue;
    float dt = uTime - ts;
    if (aKind > 0.5 && aKind < 1.5) {
      float front = ${V_AXON.toFixed(1)} * dt;
      g += step(0.0, dt) * exp(-pow((aPath - front) / 1.1, 2.0)) * exp(-dt * 0.22);
    } else if (aKind > 1.5 && aKind < 2.5) {
      g += dt > 0.0 ? 1.4 * exp(-dt * 4.5) : 0.7 * exp(-pow(dt / 0.14, 2.0));
    } else {
      float pre = -dt;
      float front = 28.0 * pre;
      g += step(0.0, pre) * step(pre, 0.7) * exp(-pow((aPath - front) / 1.1, 2.0)) * 0.55;
      g += step(0.0, dt) * exp(-dt * 7.0) * exp(-aPath * 0.14) * 0.35;
    }
  }
  for (int e = 0; e < 6; e++) {
    vec4 ev = uEvt[e];
    if (ev.w <= 0.0 || abs(aId - ev.x) > 0.5) continue;
    vec4 br = uEvtBr[e];
    bool on = abs(aBranch - br.x) < 0.5 || abs(aBranch - br.y) < 0.5 || aKind > 1.5 && aKind < 2.5;
    if (!on) continue;
    float dt = uTime - ev.z;
    if (dt < 0.0) continue;
    float d = ev.y - aPath;
    if (d < -0.5 && aKind < 1.5) continue;
    float front = 13.0 * dt;
    if (aKind > 1.5 && aKind < 2.5) d = ev.y;
    g += 0.7 * ev.w * exp(-pow((d - front) / 0.55, 2.0)) * exp(-max(d, 0.0) * 0.1) * exp(-dt * 1.8);
  }
  vGlow = g;
  vTint = texture2D(uSpk, vec2(u, (${SPIKE_SLOTS}.0 + 0.5) / ${SPIKE_SLOTS + 1}.0)).r;
  vKind = aKind;
}`
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow; varying float vTint; varying float vKind; uniform float uGlowGain;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
  {
    vec3 vdir = normalize(vViewPosition);
    float fr = pow(1.0 - abs(dot(normal, vdir)), 2.6);
    vec3 cy = vec3(0.74, 0.9, 1.0);
    totalEmissiveRadiance += vec3(0.32, 0.55, 1.0) * fr * 0.28;
    totalEmissiveRadiance += cy * (vGlow * 3.0 * uGlowGain + vTint * 0.4) * (0.7 + 0.3 * fr);
  }`
      );
  };
  m.customProgramCacheKey = () => 'np01neuron';
  return m;
}

/* ──────────────────────────── perakitan ──────────────────────────── */

export function buildMicroWorld(): MicroBuild {
  const group = new THREE.Group();
  group.name = 'NP01_MicroCortex';
  const rnd = mulberry32(20261212);
  const neurons: NeuronInfo[] = [];
  const add = (type: NeuronInfo['type'], tier: Tier, soma: THREE.Vector3, up = new THREE.Vector3(0, 1, 0)) => {
    const n: NeuronInfo = { id: neurons.length, type, tier, soma, up: up.normalize(), spikes: [], axonPts: [] };
    neurons.push(n);
    return n;
  };
  const tilt = () => new THREE.Vector3((rnd() - 0.5) * 0.16, 1, (rnd() - 0.5) * 0.16);

  // Hero cluster (tier 2)
  const H = add('pyr5', 2, new THREE.Vector3(0, 14, 0), new THREE.Vector3(0.02, 1, -0.01));
  const P = add('pyr23', 2, new THREE.Vector3(-14, 35.8, -1.5), tilt());
  const Q = add('pyr23', 2, new THREE.Vector3(9.5, 47, -4.2), tilt());
  const heroAround: Array<[number, number, number, NeuronInfo['type']]> = [
    [6.5, 16, 10, 'pyr5'], [-6, 12.5, -6.5, 'pyr5'], [-8.5, 15, 10, 'pyr5'], [7, 13, -7.5, 'pyr5'],
    [2, 41, 13, 'pyr23'], [-4.5, 42, -6.5, 'pyr23'], [15, 38, -3, 'pyr23'],
  ];
  for (const [x, y, z, t] of heroAround) add(t, 2, new THREE.Vector3(x, y, z), tilt());
  // tier 1 (kolom), tier 0 (cincin luar)
  const place = (count: number, rMin: number, rMax: number, tier: Tier) => {
    let made = 0, guard = 0;
    while (made < count && guard++ < count * 40) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rMin * rMin + rnd() * (rMax * rMax - rMin * rMin));
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const layer = rnd();
      const type: NeuronInfo['type'] = tier === 1 && layer < 0.14 ? 'inter' : layer < 0.55 ? 'pyr5' : 'pyr23';
      const y = type === 'pyr5' ? 10 + rnd() * 8 : type === 'pyr23' ? 33 + rnd() * 13 : 18 + rnd() * 25;
      const p = new THREE.Vector3(x, y, z);
      if (neurons.some((n) => n.soma.distanceTo(p) < (tier === 0 ? 4.2 : 5))) continue;
      add(type, tier, p, tilt());
      made++;
    }
  };
  place(46, 9, 26, 1);
  place(80, 26, 48, 0);

  const nNeur = neurons.length;
  // serat aferen (input) — id setelah neuron
  const affs: NeuronInfo[] = [];
  for (let k = 0; k < 3; k++) {
    const a = add('aff', 2, new THREE.Vector3(-48, 37 + k * 3.5, -6 + k * 6));
    affs.push(a);
  }

  const tb2 = new TubeBatch(), tb1 = new TubeBatch(), tb0 = new TubeBatch();
  const spines: SpineRec[] = [];
  const ctxFor = (t: Tier): Ctx =>
    t === 2
      ? { tb: tb2, rnd, step: 0.17, radial: 14, spineDensity: 5.5, spines, branchCounter: 0 }
      : t === 1
        ? { tb: tb1, rnd, step: 0.28, radial: 10, spineDensity: 2.2, spines, branchCounter: 0 }
        : { tb: tb0, rnd, step: 0.5, radial: 7, spineDensity: 0.6, spines, branchCounter: 0 };

  // ── neuron H (batang lurus) + cabang oblique hero eksplisit (posisi analitis, sama dengan kamera) ──
  const L = heroLayout();
  const cH = ctxFor(2);
  H.axonPts = pyramidal(cH, H, { skipS: L.trunkS });
  const heroBranchId = ++cH.branchCounter;
  const heroPts = L.heroPts;
  const DEND_R = L.dendR;
  const heroPath0 = L.heroPath0;
  cH.tb.addTube(heroPts, heroPts.map((_, i) => DEND_R - 0.04 * (i / (heroPts.length - 1))), {
    radial: 12, id: H.id, kind: 0, path0: heroPath0, branch: heroBranchId, capEnd: true,
  });
  const siteS = L.sites.map((q) => q.s);
  for (let s = 0.8; s < 11.6; s += 0.19) {
    if (siteS.some((q) => Math.abs(q - s) < 0.42)) continue;
    const p = L.dendAt(s);
    const tan = L.dendAt(Math.min(12, s + 0.1)).sub(p).normalize();
    const nn = perpTo(tan, rnd).addScaledVector(tan, 0.2).normalize();
    const typ = rnd();
    spines.push({
      p: p.addScaledVector(nn, DEND_R * 0.85), n: nn, len: typ < 0.6 ? 0.15 : typ < 0.85 ? 0.19 : 0.08, thick: typ < 0.6 ? 1 : typ < 0.85 ? 0.7 : 1.15,
      id: H.id, path: heroPath0 + s, branch: heroBranchId,
    });
  }
  const sites = L.sites;

  // ── neuron P & Q, axon presinaptik dirutekan lewat bouton ──
  const cP = ctxFor(2);
  cP.branchCounter = 0;
  P.axonPts = pyramidal(cP, P);
  // kolateral P: dari axon P (turun 2 unit) → horizontal melewati bouton 0 & 1 → lanjut
  const pDown = P.soma.clone().add(new THREE.Vector3(0, -0.8 - 2.2, 0));
  const pCol = [
    P.soma.clone().add(new THREE.Vector3(0, -0.75, 0)),
    pDown,
    pDown.clone().lerp(sites[0].bouton, 0.35).add(new THREE.Vector3(0, -0.4, 0.4)),
    sites[0].bouton.clone().add(new THREE.Vector3(-1.5, 0.05, -0.12)),
    sites[0].bouton.clone(),
    sites[1].bouton.clone(),
    sites[1].bouton.clone().add(new THREE.Vector3(1.6, 0.1, 0.25)),
    sites[1].bouton.clone().add(new THREE.Vector3(6, 0.9, 1.6)),
    sites[1].bouton.clone().add(new THREE.Vector3(11, 1.2, 3.6)),
  ];
  const pColPts = resample(pCol, cP.step);
  const colR = pColPts.map(() => 0.036);
  cP.tb.addTube(pColPts, colR, { radial: 9, id: P.id, kind: 1, path0: 0, branch: ++cP.branchCounter, capEnd: true });
  const pathAlong = (pts: THREE.Vector3[], target: THREE.Vector3) => {
    let acc = 0, best = 1e9, bestAcc = 0;
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) acc += pts[i].distanceTo(pts[i - 1]);
      const d = pts[i].distanceTo(target);
      if (d < best) { best = d; bestAcc = acc; }
    }
    return bestAcc;
  };
  const cQ = ctxFor(2);
  cQ.branchCounter = 0;
  Q.axonPts = pyramidal(cQ, Q);
  const B3 = sites[2].bouton;
  const qCol = [
    Q.soma.clone().add(new THREE.Vector3(0, -0.6, 0)),
    Q.soma.clone().add(new THREE.Vector3(-0.6, -4, 0.3)),
    B3.clone().add(new THREE.Vector3(0.4, 4.5, -2.6)),
    B3.clone().add(new THREE.Vector3(0.15, 0.2, -1.5)),
    B3.clone().add(new THREE.Vector3(0.04, 0, -0.5)),
    B3.clone(),
    B3.clone().add(new THREE.Vector3(-0.04, -0.02, 0.5)),
    B3.clone().add(new THREE.Vector3(-0.2, -0.4, 1.6)),
    B3.clone().add(new THREE.Vector3(-1.2, -5, 3.5)),
    B3.clone().add(new THREE.Vector3(-2, -12, 4.5)),
  ];
  const qColPts = resample(qCol, cQ.step);
  cQ.tb.addTube(qColPts, qColPts.map(() => 0.036), { radial: 9, id: Q.id, kind: 1, path0: 0, branch: ++cQ.branchCounter, capEnd: true });
  const boutonPath = [pathAlong(pColPts, sites[0].bouton), pathAlong(pColPts, sites[1].bouton), pathAlong(qColPts, sites[2].bouton)];

  // ── neuron lain ──
  for (const n of neurons) {
    if (n === H || n === P || n === Q || n.type === 'aff') continue;
    const c = ctxFor(n.tier);
    n.axonPts = n.type === 'inter' ? interneuron(c, n) : pyramidal(c, n);
  }
  // ── serat aferen: masuk dari −x, bercabang di kolom ──
  for (const a of affs) {
    const c = ctxFor(1);
    const main = walk(a.soma, new THREE.Vector3(1, 0, 0), 92, 0.05, rnd, new THREE.Vector3(1, 0, 0), 0.08).slice(0, 93);
    const mp = addBranch(c, main, 0.085, 0.065, { id: a.id, kind: 1, path0: 0, spiny: false, beads: true });
    a.axonPts = [...mp];
    for (let k = 0; k < 6; k++) {
      const at = 36 + k * 6 + rnd() * 2;
      const i = Math.min(mp.length - 1, Math.floor(at / c.step));
      const cp = addBranch(c, walk(mp[i], randUnit(rnd).setX(0).normalize(), 6 + rnd() * 8, 0.18, rnd), 0.05, 0.04, { id: a.id, kind: 1, path0: at, spiny: false, beads: true });
      a.axonPts.push(...cp);
    }
  }

  // ── pembuluh: arteriol penembus + kapiler ──
  const vb = new TubeBatch();
  for (const [x, z] of [[-17, 9], [15, 13], [3, -19], [-30, -22], [33, -6]] as const) {
    const art = walk(new THREE.Vector3(x, 61.5, z), new THREE.Vector3(0, -1, 0), 60, 0.05, rnd, new THREE.Vector3(0, -1, 0), 0.08);
    const ap = resample(art, 0.6);
    vb.addTube(ap, ap.map((_, i) => 0.95 - 0.35 * (i / (ap.length - 1))), { radial: 14, kind: 5, capEnd: true });
    for (let k = 0; k < 6; k++) {
      const i = 6 + Math.floor(rnd() * (ap.length - 8));
      const cap = resample(walk(ap[i], randUnit(rnd).setY(-0.3).normalize(), 10 + rnd() * 10, 0.3, rnd), 0.5);
      vb.addTube(cap, cap.map(() => 0.3), { radial: 9, kind: 5, capEnd: true });
    }
  }

  // ── mesh ──
  const spk = buildSpikeTexture(neurons.length);
  const uniforms: NeuronUniforms = {
    uTime: { value: 0 },
    uSpk: { value: spk.tex },
    uSpkW: { value: neurons.length },
    uEvt: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uEvtBr: { value: Array.from({ length: 6 }, () => new THREE.Vector4(-9, -9, -9, -9)) },
    uGlowGain: { value: 1 },
  };
  const mat = makeNeuronMaterial(uniforms);
  for (const [tb, name] of [[tb2, 'Neurons_T2'], [tb1, 'Neurons_T1'], [tb0, 'Neurons_T0']] as const) {
    if (!tb.vertexCount) continue;
    const mesh = new THREE.Mesh(tb.build(), mat);
    mesh.name = name;
    group.add(mesh);
  }
  // duri (instanced)
  const sg = spineGeometry();
  const inst = new THREE.InstancedMesh(sg, mat, spines.length);
  inst.name = 'Dendritic_Spines';
  const aId = new Float32Array(spines.length), aPath = new Float32Array(spines.length), aKind = new Float32Array(spines.length), aBr = new Float32Array(spines.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0);
  spines.forEach((s, i) => {
    q.setFromUnitVectors(yAxis, s.n);
    sc.set(s.len * 0.55 * s.thick, s.len, s.len * 0.55 * s.thick);
    m4.compose(s.p, q, sc);
    inst.setMatrixAt(i, m4);
    aId[i] = s.id;
    aPath[i] = s.path;
    aKind[i] = 3;
    aBr[i] = s.branch;
  });
  sg.setAttribute('aId', new THREE.InstancedBufferAttribute(aId, 1));
  sg.setAttribute('aPath', new THREE.InstancedBufferAttribute(aPath, 1));
  sg.setAttribute('aKind', new THREE.InstancedBufferAttribute(aKind, 1));
  sg.setAttribute('aBranch', new THREE.InstancedBufferAttribute(aBr, 1));
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  group.add(inst);

  const vesMat = new THREE.MeshPhysicalMaterial({ color: '#7d1820', roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.25, sheen: 0.4, sheenColor: new THREE.Color('#ff8a8a') });
  const vesMesh = new THREE.Mesh(vb.build(), vesMat);
  vesMesh.name = 'Penetrating_Arterioles';
  group.add(vesMesh);

  // ── jadwal spike ──
  const hero: HeroSites = {
    dendrite: heroPts,
    branchPath0: heroPath0,
    sites,
    boutonPath,
    P: P.id,
    Q: Q.id,
    H: H.id,
    heroBranches: [heroBranchId, 1],
    dendR: DEND_R,
  };
  scheduleSpikes(neurons, nNeur, affs, hero, rnd);

  const update = (t: number) => {
    uniforms.uTime.value = t;
    spk.fill(neurons, t);
    // event sinaptik hero → dendrit H
    const evs = heroEvents().filter((e) => e.t <= t && t - e.t < 2.2).slice(-6);
    for (let i = 0; i < 6; i++) {
      const e = evs[i];
      if (e) {
        uniforms.uEvt.value[i].set(H.id, sites[e.site].pathAtSite, e.t, e.amp);
        uniforms.uEvtBr.value[i].set(heroBranchId, 1, -9, -9);
      } else uniforms.uEvt.value[i].set(0, 0, 0, 0);
    }
  };
  return {
    group,
    neurons,
    hero,
    spikeTex: spk.tex,
    material: mat,
    uniforms,
    update,
    dispose: () => {
      group.traverse((o) => {
        const mm = o as THREE.Mesh;
        if (mm.geometry) mm.geometry.dispose();
      });
      mat.dispose();
      vesMat.dispose();
      spk.tex.dispose();
    },
  };
}

/* ──────────────────────────── aktivitas ──────────────────────────── */

/** Kedatangan potensial aksi di bouton hero (detik film) & respons pascasinaptik relatif. */
export interface HeroEvent { t: number; site: 0 | 1 | 2; amp: number }
export function heroEvents(): HeroEvent[] {
  const ev: HeroEvent[] = [];
  // P: transmisi pertama (situs 0 baru terbentuk + situs 1), lalu kereta penguatan
  const pTrain = [S01.firstTransmit, 17.22, 17.84, 18.36];
  pTrain.forEach((t, i) => {
    ev.push({ t, site: 0, amp: 0.75 });
    ev.push({ t, site: 1, amp: 0.55 + i * 0.32 });
  });
  // Q: respons melemah
  [19.32, 19.86, 20.34].forEach((t, i) => ev.push({ t, site: 2, amp: [0.85, 0.5, 0.24][i] }));
  return ev.sort((a, b) => a.t - b.t);
}

function scheduleSpikes(neurons: NeuronInfo[], nNeur: number, affs: NeuronInfo[], hero: HeroSites, rnd: () => number) {
  const T0 = S01.microIn - 1, T1 = 40;
  const quietHero = (id: number, t: number) => (id === hero.H || id === hero.P || id === hero.Q) && t > S01.takeB - 0.8 && t < S01.takeC;
  // aktivitas dasar jarang (jaringan "relatif tenang")
  for (let i = 0; i < nNeur; i++) {
    const rate = 0.09 + rnd() * 0.07;
    let t = T0 + rnd() * 4;
    while (t < T1) {
      if (!quietHero(i, t)) neurons[i].spikes.push(t);
      t += -Math.log(1 - rnd()) / rate;
    }
  }
  // tiga input (learn / practice / unfamiliar) → burst aferen → target terdekat → tetangga
  const inputs = [S01.inputLearn, S01.inputPractice, S01.inputUnfamiliar];
  const used = new Set<number>([hero.H, hero.P, hero.Q]);
  affs.forEach((a, k) => {
    const t0 = inputs[k] - 40 / V_AXON + 0.05; // denyut tiba di kolom
    for (let b = 0; b < 3; b++) a.spikes.push(t0 + b * 0.13);
    const arrive = inputs[k];
    const endPts = a.axonPts.filter((p) => p.x > -15);
    const cand = neurons
      .slice(0, nNeur)
      .filter((n) => n.tier >= 1 && !used.has(n.id))
      .map((n) => ({ n, d: Math.min(...endPts.map((p) => p.distanceTo(n.soma))) }))
      .sort((x, y) => x.d - y.d)
      .slice(0, 4);
    cand.forEach((c, j) => {
      used.add(c.n.id);
      const ts = arrive + 0.25 + j * 0.11;
      c.n.spikes.push(ts, ts + 0.32);
      // tetangga
      const nbr = neurons
        .slice(0, nNeur)
        .filter((m) => m.tier >= 1 && !used.has(m.id))
        .sort((x, y) => x.soma.distanceTo(c.n.soma) - y.soma.distanceTo(c.n.soma))
        .slice(0, 2);
      nbr.forEach((m, q) => m.spikes.push(ts + 0.42 + q * 0.13));
    });
  });
  // Take B: spike P/Q diatur agar denyut tiba di bouton pada waktu event
  for (const e of heroEvents()) {
    const pre = e.site === 2 ? hero.Q : hero.P;
    const tSpike = e.t - hero.boutonPath[e.site] / V_AXON;
    const arr = neurons[pre].spikes;
    if (!arr.some((x) => Math.abs(x - tSpike) < 0.01)) arr.push(tSpike);
  }
  // neuron H menembak setelah input yang telah menguat
  neurons[hero.H].spikes.push(18.62);
  // Take C: jalur A memudar, jalur B menguat (tint diatur di fill)
  const pool = neurons.slice(0, nNeur).filter((n) => n.tier >= 1 && !used.has(n.id));
  const chainA = pool.filter((n) => n.soma.x < 0).slice(0, 7);
  const chainB = pool.filter((n) => n.soma.x > 0).slice(0, 7);
  chainA.forEach((n, i) => n.spikes.push(21.0 + i * 0.17, 21.9 + i * 0.2));
  chainB.forEach((n, i) => n.spikes.push(21.65 + i * 0.17, 22.45 + i * 0.15, 23.15 + i * 0.13));
  for (const n of neurons) n.spikes.sort((a, b) => a - b);
  CHAIN_A = new Set(chainA.map((n) => n.id));
  CHAIN_B = new Set(chainB.map((n) => n.id));
}
let CHAIN_A = new Set<number>();
let CHAIN_B = new Set<number>();

function buildSpikeTexture(count: number) {
  const W = count, Hh = SPIKE_SLOTS + 1;
  const data = new Float32Array(W * Hh * 4).fill(-100);
  const tex = new THREE.DataTexture(data, W, Hh, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  const fill = (neurons: NeuronInfo[], t: number) => {
    const sm = (a: number, b: number, x: number) => {
      const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return k * k * (3 - 2 * k);
    };
    for (let i = 0; i < W; i++) {
      const sp = neurons[i].spikes;
      // spike dalam jendela [t − 3.5, t + 0.75] — 8 terakhir
      let hi = sp.length;
      while (hi > 0 && sp[hi - 1] > t + 0.75) hi--;
      let lo = hi;
      while (lo > 0 && hi - lo < SPIKE_SLOTS && sp[lo - 1] > t - 3.5) lo--;
      for (let s = 0; s < SPIKE_SLOTS; s++) {
        const k = lo + s;
        data[(s * W + i) * 4] = k < hi ? sp[k] : -100;
      }
      let tint = 0;
      if (CHAIN_A.has(i)) tint = sm(20.6, 21.2, t) * (1 - sm(21.8, 23.4, t));
      if (CHAIN_B.has(i)) tint = sm(21.5, 23.6, t);
      data[(SPIKE_SLOTS * W + i) * 4] = tint;
    }
    tex.needsUpdate = true;
  };
  return { tex, fill };
}

/** Tata letak cabang hero neuron H (analitis & deterministik — dipakai dunia DAN kamera s01Doc). */
export function heroLayout() {
  const soma = new THREE.Vector3(0, 14, 0);
  const up = new THREE.Vector3(0.02, 1, -0.01).normalize();
  const somaR = 0.95;
  const apexStart = soma.clone().addScaledVector(up, somaR * 1.6);
  const trunkS = (35 - apexStart.y) / up.y;
  const origin = apexStart.clone().addScaledVector(up, trunkS);
  const hd: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) hd.push(new THREE.Vector3(origin.x + i, origin.y + 0.9 * Math.sin(i * 0.18) + i * 0.12, origin.z + 0.35 * Math.sin(i * 0.5) + i * 0.08));
  const heroPts = resample(hd, 0.22);
  const dendAt = (s: number) => {
    const f = Math.min(1, Math.max(0, s / 12)) * (heroPts.length - 1);
    const i = Math.min(heroPts.length - 2, Math.floor(f));
    return heroPts[i].clone().lerp(heroPts[i + 1], f - i);
  };
  const tan = (s: number) => dendAt(Math.min(12, s + 0.05)).sub(dendAt(Math.max(0, s - 0.05))).normalize();
  const dendR = 0.11;
  const heroPath0 = somaR + trunkS;
  const REACH = 0.36;
  const wanted = [new THREE.Vector3(0, 1, 0.12), new THREE.Vector3(0, 1, -0.12), new THREE.Vector3(0, -1, 0.1)];
  const sites = [5.2, 6.45, 7.7].map((s, k) => {
    const t = tan(s);
    const dir = wanted[k].clone().addScaledVector(t, -wanted[k].dot(t)).normalize();
    const base = dendAt(s);
    return { s, base: base.clone().addScaledVector(dir, dendR * 0.82), dir, bouton: base.clone().addScaledVector(dir, REACH), pathAtSite: heroPath0 + s };
  });
  const sitePoint = (k: number) => sites[k].base.clone().lerp(sites[k].bouton, 0.5);
  return { origin, heroPts, dendAt, sites, sitePoint, heroPath0, dendR, trunkS };
}
