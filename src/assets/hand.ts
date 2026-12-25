/**
 * Tangan berjari: telapak, empat jari tiga ruas, dan jempol, bergaris tinta seperti badan tokohnya. Satu kulit yang ditekuk
 * lima belas tulang, jadi murah walau orangnya banyak. Bentuk jadinya (mengepal, mencubit, menunjuk) ada di
 * src/sim/acting/handshapes.ts.
 *
 * Ruang tangan: asal di pergelangan, +z ke ujung jari, +y punggung tangan, jempol di +x untuk tangan kanan dan −x untuk kiri.
 */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type V3 = [number, number, number];
const DEG = Math.PI / 180;

/** Sudut semua sendi satu tangan, derajat. Jari: pangkal lalu ruas tengah (ujungnya mengikuti). `spread` = merenggang. */
export interface HandPose {
  i1: number; i2: number; m1: number; m2: number; r1: number; r2: number; p1: number; p2: number;
  spread: number;
  /** jempol: menjauh dari telapak, menyilang ke arah kelingking, bantalannya berputar menghadap jari lain, lalu dua ruasnya */
  ta: number; tc: number; to: number; t1: number; t2: number;
}

/** Panjang ruas, jari-jari, dan letak pangkal tiap jari di tangan kanan. */
const FINGERS: Array<{ at: V3; len: V3; r: number; splay: number }> = [
  { at: [0.0265, 0.001, 0.067], len: [0.031, 0.021, 0.0165], r: 0.0096, splay: 1 },
  { at: [0.0088, 0.0035, 0.0715], len: [0.034, 0.023, 0.0172], r: 0.0099, splay: 0.25 },
  { at: [-0.0092, 0.002, 0.0685], len: [0.0315, 0.0215, 0.0165], r: 0.0095, splay: -0.45 },
  { at: [-0.0262, -0.0025, 0.0605], len: [0.025, 0.0165, 0.0142], r: 0.0084, splay: -1.2 },
];
const THUMB = { at: [0.0175, -0.0055, 0.016] as V3, len: [0.034, 0.0265, 0.0215] as V3, r: 0.0117 };
/** Putaran pangkal jempol kanan: +z sepanjang jempol, −y = bantalannya, ke situ kedua ruasnya menekuk. */
function thumbTurn(away: number, across: number, oppose: number) {
  const a = away * DEG, c = across * DEG, o = oppose * DEG, z = new T.Vector3(-Math.sin(c) * Math.cos(a), -Math.sin(a), Math.cos(c) * Math.cos(a));
  const y = new T.Vector3(Math.cos(o), -Math.sin(o), 0).addScaledVector(z, -(Math.cos(o) * z.x - Math.sin(o) * z.y)).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y, z), y, z));
}
const flip = (q: T.Quaternion) => new T.Quaternion(q.x, -q.y, -q.z, q.w);
const THUMB_REST = thumbTurn(12, -44, 10);

type Ring = [z: number, rx: number, ry: number, y?: number, x?: number];
/** Kulit dari cincin-cincin lonjong di sepanjang z, ujungnya ditutup. `boxy` > 1 = penampangnya mendekati kotak. */
function skin(rings: Ring[], grow: number, boxy = 1, around = 14) {
  const pos: number[] = [], idx: number[] = [], n = rings.length;
  const lobe = (a: number) => { const c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** (2 * boxy) + Math.abs(s) ** (2 * boxy)) ** (-0.5 / boxy); return [c * k, s * k]; };
  for (const [z, rx, ry, y = 0, x = 0] of rings) for (let k = 0; k < around; k++) { const [c, s] = lobe((k / around) * Math.PI * 2); pos.push(x + c * rx, y + s * ry, z); }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < around; k++) { const a = i * around + k, b = i * around + ((k + 1) % around); idx.push(a, b, a + around, b, b + around, a + around); }
  for (const i of [0, n - 1]) {
    const [z, , , y = 0, x = 0] = rings[i], c = pos.length / 3, o = i * around;
    pos.push(x, y, z + (i ? 0.0008 : -0.0008));
    for (let k = 0; k < around; k++) idx.push(...(i ? [o + k, o + ((k + 1) % around), c] : [o + ((k + 1) % around), o + k, c]));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (grow) { const p = g.attributes.position, m = g.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + m.getX(i) * grow, p.getY(i) + m.getY(i) * grow, p.getZ(i) + m.getZ(i) * grow); }
  return g;
}
/** Bobot tulang: `bones` berurutan dari pangkal, `joints` = letak sendi di antaranya sepanjang z. */
function weigh(g: T.BufferGeometry, bones: number[], joints: number[], soft = 0.0065) {
  const p = g.attributes.position, index = new Uint16Array(p.count * 4), weight = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    let k = 0;
    while (k < joints.length && z > joints[k] + soft) k++;
    const u = k < joints.length ? T.MathUtils.smoothstep(z, joints[k] - soft, joints[k] + soft) : 0;
    index.set([bones[k], bones[Math.min(k + 1, bones.length - 1)], 0, 0], i * 4);
    weight.set([1 - u, u, 0, 0], i * 4);
  }
  g.setAttribute('skinIndex', new T.BufferAttribute(index, 4));
  g.setAttribute('skinWeight', new T.BufferAttribute(weight, 4));
  return g;
}
/** Ruas-ruas satu jari: menggembung sedikit di sendinya, membulat di ujungnya. */
function fingerRings(len: V3, r: number, root: number): Ring[] {
  const [a, b, c] = len, L = a + b + c, w = (z: number, k: number): Ring => [z, r * k, r * k * 0.94];
  return [w(-root, 0.9), w(-0.004, 1.04), w(0.006, 1.02), w(a * 0.5, 0.95), w(a - 0.007, 0.985), w(a, 1.0), w(a + 0.007, 0.965), w(a + b * 0.5, 0.92), w(a + b - 0.0055, 0.94), w(a + b, 0.95), w(a + b + 0.006, 0.92), w(L - c * 0.42, 0.885), w(L - 0.0052, 0.76), w(L - 0.0018, 0.54), w(L, 0.27)];
}
const PALM: Ring[] = [
  [-0.036, 0.0262, 0.0258], [-0.02, 0.0258, 0.0245], [-0.004, 0.0262, 0.0222], [0.008, 0.0288, 0.0198, -0.001], [0.022, 0.0332, 0.0182, -0.002], [0.038, 0.0364, 0.0168, -0.0018],
  [0.052, 0.0376, 0.0152, -0.0008], [0.063, 0.0374, 0.0132, 0.0006], [0.0705, 0.0346, 0.0104, 0.0014], [0.0755, 0.029, 0.0068, 0.0018],
];

/** Tulang: 0 pergelangan, 1..12 jari telunjuk sampai kelingking, 13..15 jempol. */
function shape(grow: number) {
  const parts = [weigh(skin(PALM, grow, 1.25, 20), [0], [])];
  FINGERS.forEach((f, i) => {
    const g = weigh(skin(fingerRings(f.len, f.r, 0.013), grow), [0, 1 + i * 3, 2 + i * 3, 3 + i * 3], [0, f.len[0], f.len[0] + f.len[1]]);
    parts.push(g.translate(...f.at));
  });
  const [a, b] = THUMB.len, rings = fingerRings(THUMB.len, THUMB.r, 0.006).map(([z, x, y], i): Ring => [z, x * (i < 4 ? 1.34 - 0.08 * i : 1.03), y * (i < 4 ? 1.22 - 0.06 * i : 1)]);
  parts.push(weigh(skin(rings, grow), [13, 14, 15], [a, a + b]).applyQuaternion(THUMB_REST).translate(...THUMB.at));
  return mergeGeometries(parts, false)!;
}
/** Kuku: tempelan tipis di punggung ujung jari. */
function nails() {
  const plate = (r: number, bone: number, z: number) => {
    const g = new T.SphereGeometry(1, 12, 8).scale(r * 0.64, r * 0.3, r * 0.82).translate(0, r * 0.7, z);
    g.deleteAttribute('uv');
    return weigh(g, [bone], []);
  };
  const parts = FINGERS.map((f, i) => plate(f.r, 3 + i * 3, f.len[0] + f.len[1] + f.len[2] - f.r * 0.95).translate(...f.at));
  parts.push(plate(THUMB.r, 15, THUMB.len[0] + THUMB.len[1] + THUMB.len[2] - THUMB.r * 0.95).applyQuaternion(THUMB_REST).translate(...THUMB.at));
  return mergeGeometries(parts, false)!;
}
/** Tangan kiri = cermin tangan kanan. */
function mirror(g: T.BufferGeometry) {
  const m = g.clone();
  for (const k of ['position', 'normal']) { const a = m.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); }
  const x = m.index!;
  for (let i = 0; i < x.count; i += 3) { const a = x.getX(i); x.setX(i, x.getX(i + 1)); x.setX(i + 1, a); }
  return m;
}
let cache: { fill: T.BufferGeometry; ink: T.BufferGeometry; nail: T.BufferGeometry }[] | undefined;
const shapes = () => (cache ??= (() => { const right = { fill: shape(0), ink: shape(0.0036), nail: nails() }; return [{ fill: mirror(right.fill), ink: mirror(right.ink), nail: mirror(right.nail) }, right]; })());

const qa = new T.Quaternion(), qb = new T.Quaternion(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0);

/** Putaran tiap tulang terhadap induknya untuk satu pose. `sd` = 1 tangan kiri, −1 kanan. */
function turns(sd: 1 | -1, p: HandPose, set: (bone: number, q: T.Quaternion) => void) {
  const side = -sd;
  FINGERS.forEach((f, i) => {
    const [a, b] = [[p.i1, p.i2], [p.m1, p.m2], [p.r1, p.r2], [p.p1, p.p2]][i];
    // Jari yang menekuk saling merapat, seperti mengepal.
    const open = p.spread * f.splay * Math.max(0, 1 - Math.max(0, a) / 80) * side;
    set(1 + i * 3, qa.setFromAxisAngle(Y, open * DEG).multiply(qb.setFromAxisAngle(X, a * DEG)));
    set(2 + i * 3, qa.setFromAxisAngle(X, b * DEG));
    set(3 + i * 3, qa.setFromAxisAngle(X, b * 0.62 * DEG));
  });
  const root = thumbTurn(p.ta, p.tc, p.to);
  set(13, side > 0 ? root : flip(root));
  set(14, qa.setFromAxisAngle(X, p.t1 * DEG));
  set(15, qa.setFromAxisAngle(X, p.t2 * DEG));
}
/** Letak ujung jempol dan ujung telunjuk di ruang tangan, untuk mencubit benda tepat di antaranya. */
export function fingertips(sd: 1 | -1, p: HandPose) {
  const q: T.Quaternion[] = [], side = -sd;
  turns(sd, p, (b, r) => { q[b] = r.clone(); });
  const chain = (at: V3, len: V3, first: number) => {
    const o = new T.Vector3(at[0] * side, at[1], at[2]), r = new T.Quaternion();
    for (let k = 0; k < 3; k++) { r.multiply(q[first + k]); o.add(new T.Vector3(0, 0, len[k] - (k === 2 ? 0.006 : 0)).applyQuaternion(r)); }
    return { o, pad: new T.Vector3(0, -1, 0).applyQuaternion(r) };
  };
  const finger = chain(FINGERS[0].at, FINGERS[0].len, 1), thumb = chain(THUMB.at, THUMB.len, 13);
  return { index: finger.o, thumb: thumb.o, indexPad: finger.pad, thumbPad: thumb.pad, mid: finger.o.clone().lerp(thumb.o, 0.5) };
}

export class HandModel {
  readonly group = new T.Group();
  readonly fill: T.SkinnedMesh;
  readonly ink: T.SkinnedMesh;
  readonly nail: T.SkinnedMesh;
  private bones: T.Bone[];

  /** `sd` = 1 tangan kiri, −1 tangan kanan. */
  constructor(readonly sd: 1 | -1, skinMat: T.Material, inkMat: T.Material, nailMat: T.Material | null) {
    const side = -sd, g = shapes()[sd === 1 ? 0 : 1], bones = (this.bones = Array.from({ length: 16 }, () => new T.Bone()));
    const chain = (at: V3, len: V3, first: number) => {
      bones[0].add(bones[first]);
      bones[first].position.set(at[0] * side, at[1], at[2]);
      for (let k = 1; k < 3; k++) { bones[first + k - 1].add(bones[first + k]); bones[first + k].position.set(0, 0, len[k - 1]); }
    };
    FINGERS.forEach((f, i) => chain(f.at, f.len, 1 + i * 3));
    chain(THUMB.at, THUMB.len, 13);
    bones[13].quaternion.copy(side > 0 ? THUMB_REST : flip(THUMB_REST));
    bones[0].updateMatrixWorld(true);
    const skeleton = new T.Skeleton(bones), one = new T.Matrix4();
    const make = (geo: T.BufferGeometry, m: T.Material, shadow: boolean) => {
      const o = new T.SkinnedMesh(geo, m);
      o.bind(skeleton, one);
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = shadow;
      this.group.add(o);
      return o;
    };
    this.group.name = 'Hand';
    this.group.add(bones[0]);
    this.fill = make(g.fill, skinMat, true);
    this.ink = make(g.ink, inkMat, false);
    this.nail = make(g.nail, nailMat ?? skinMat, false);
    this.nail.visible = !!nailMat;
  }
  pose(p: HandPose) {
    turns(this.sd, p, (b, q) => this.bones[b].quaternion.copy(q));
  }
}
