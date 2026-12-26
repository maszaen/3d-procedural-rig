/**
 * Tangan berjari: satu kulit utuh dari pergelangan, telapak, sampai ujung jari, dengan selaput halus di pangkal jarinya, bantalan
 * jempol, dan garis tinta tipis hanya di tepinya. Permukaannya dibentuk dari rumus jarak sekali saja, lalu ditekuk enam belas
 * tulang, jadi murah walau orangnya banyak. Bentuk jadinya (mengepal, mencubit, menunjuk) ada di src/sim/acting/handshapes.ts.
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

/** Letak pangkal tiap jari tangan kanan, panjang tiga ruasnya, jari-jari di pangkal dan ujungnya, renggangnya, dan renggang saat kulitnya dibentuk. */
export const FINGERS: Array<{ at: V3; len: V3; r: [number, number]; splay: number; open: number }> = [
  { at: [0.0282, -0.0005, 0.0665], len: [0.0295, 0.0205, 0.0172], r: [0.0112, 0.0089], splay: 1, open: 15 },
  { at: [0.0094, 0.0018, 0.0705], len: [0.0325, 0.0228, 0.0178], r: [0.0115, 0.0092], splay: 0.25, open: 4 },
  { at: [-0.0096, 0.0008, 0.068], len: [0.0302, 0.0212, 0.0172], r: [0.0111, 0.0088], splay: -0.45, open: -7 },
  { at: [-0.0276, -0.0028, 0.061], len: [0.0238, 0.0164, 0.0148], r: [0.0099, 0.0079], splay: -1.2, open: -19 },
];
export const THUMB = { at: [0.0205, -0.0062, 0.0185] as V3, len: [0.0345, 0.0262, 0.0212] as V3, r: [0.0142, 0.0108] as [number, number] };
/** Putaran pangkal jempol kanan: +z sepanjang jempol, −y = bantalannya, ke situ kedua ruasnya menekuk. */
function thumbTurn(away: number, across: number, oppose: number) {
  const a = away * DEG, c = across * DEG, o = oppose * DEG, z = new T.Vector3(-Math.sin(c) * Math.cos(a), -Math.sin(a), Math.cos(c) * Math.cos(a));
  const y = new T.Vector3(Math.cos(o), -Math.sin(o), 0).addScaledVector(z, -(Math.cos(o) * z.x - Math.sin(o) * z.y)).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y, z), y, z));
}
const flip = (q: T.Quaternion) => new T.Quaternion(q.x, -q.y, -q.z, q.w);
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0);
/** Tangan saat kulitnya dibentuk: jari terbuka supaya tidak saling menempel. */
const THUMB_REST = thumbTurn(16, -46, 22), OPEN = FINGERS.map((f) => new T.Quaternion().setFromAxisAngle(Y, f.open * DEG));

/* ───────── Bentuknya: jarak ke permukaan tangan ───────── */

/** Batang membulat dari a ke b, jari-jarinya berubah dari ra ke rb. `flat` memipihkannya ke arah punggung tangan. */
interface Rod { a: T.Vector3; b: T.Vector3; ra: number; rb: number; flat: number }
const rod = (a: T.Vector3, b: T.Vector3, ra: number, rb = ra, flat = 1): Rod => ({ a, b, ra, rb, flat });
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
function far(q: Rod, x: number, y: number, z: number) {
  const { a, b } = q, bx = b.x - a.x, by = (b.y - a.y) / q.flat, bz = b.z - a.z, px = x - a.x, py = (y - a.y) / q.flat, pz = z - a.z, n = bx * bx + by * by + bz * bz;
  const u = n ? Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / n)) : 0;
  return Math.hypot(px - bx * u, py - by * u, pz - bz * u) - (q.ra + (q.rb - q.ra) * u);
}
/** Gabungan yang melebur sejauh `k`. */
const melt = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };

interface Digit { root: T.Matrix4; back: T.Matrix4; rods: Rod[]; len: V3 }
const digits: Digit[] = [...FINGERS.map((f, i) => ({ ...f, turn: OPEN[i] })), { ...THUMB, turn: THUMB_REST }].map(({ at, len: [a, b, c], r: [r0, r1], turn }, i) => {
  const root = new T.Matrix4().compose(v(...at), turn, v(1, 1, 1)), p = (y: number, z: number) => v(0, y, z).applyMatrix4(root), mid = r0 * 0.6 + r1 * 0.4, L = a + b + c;
  // Ruas pangkal sedikit gemuk di bantalannya, sendinya menonjol halus, ujungnya membulat.
  const rods = [rod(p(-0.0008, i === 4 ? -0.004 : -0.012), p(-0.0008, a * 0.62), r0, mid * 1.02), rod(p(-0.0006, a * 0.6), p(-0.0002, a + b * 0.45), mid * 0.99, mid * 0.97), rod(p(0, a), p(0, a), mid * 1.03), rod(p(-0.0002, a + b * 0.4), p(-0.0004, L - r1), mid * 0.965, r1), rod(p(0, a + b), p(0, a + b), (mid + r1) * 0.505)];
  return { root, back: root.clone().invert(), rods, len: [a, b, c] };
});
/** Telapak: empat tulang telapak yang melebur, bantalan kelingking, punggung yang sedikit melengkung, lalu pergelangan lonjong. */
const PALM: Rod[] = [
  ...FINGERS.map((f, i) => rod(v([0.0112, 0.0042, -0.0042, -0.0112][i], [-0.002, 0, 0, -0.002][i], 0.004), v(f.at[0] * 0.985, f.at[1] - 0.0024, f.at[2] - 0.006), 0.0172, [0.0126, 0.0131, 0.0127, 0.0116][i])),
  rod(v(-0.0165, -0.0085, 0.016), v(-0.0215, -0.0072, 0.044), 0.0122, 0.0104),
  rod(v(0.006, -0.0065, 0.05), v(-0.012, -0.0065, 0.05), 0.0104, 0.0104),
  // Pergelangannya bola tertutup di titik tekuknya: setajam apa pun tangannya menekuk, lengannya selalu bertemu kulit.
  rod(v(0, 0, -0.003), v(0, 0, 0.004), 0.0262, 0.0238, 0.93),
];
/** Bantalan jempol, ikut bergerak bersama pangkal jempolnya. */
const BALL = rod(v(0.0118, -0.0068, 0.008), v(0, -0.0004, 0.02).applyMatrix4(digits[4].root), 0.0148, 0.0136);

function surface(x: number, y: number, z: number) {
  let palm = far(PALM[0], x, y, z);
  for (let i = 1; i < PALM.length; i++) palm = melt(palm, far(PALM[i], x, y, z), i < 4 ? 0.007 : i === 6 ? 0.02 : 0.012);
  palm = melt(palm, far(BALL, x, y, z), 0.014);
  // Jari melebur ke telapaknya sendiri, tidak ke jari di sebelahnya: di antaranya tinggal selaput.
  let d = palm;
  for (let i = 0; i < 5; i++) {
    let q = far(digits[i].rods[0], x, y, z);
    for (let k = 1; k < 5; k++) q = melt(q, far(digits[i].rods[k], x, y, z), 0.005);
    d = Math.min(d, melt(palm, q, i === 4 ? 0.016 : 0.0085));
  }
  return d;
}

/** Kulit dari rumus jaraknya: titik di tiap kotak yang dilewati permukaan, ditarik tepat ke permukaannya. */
function skinOf(cell: number) {
  const lo = [-0.066, -0.05, -0.036], hi = [0.1, 0.034, 0.16], n = lo.map((a, i) => Math.ceil((hi[i] - a) / cell) + 1), at = (i: number, k: number) => lo[k] + i * cell;
  const [nx, ny, nz] = n, val = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = surface(at(i, 0), at(j, 1), at(k, 2));
  const cellAt = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], nor: number[] = [], idx: number[] = [], g = new T.Vector3(), E = 0.0004;
  const grad = (x: number, y: number, z: number) => g.set(surface(x + E, y, z) - surface(x - E, y, z), surface(x, y + E, z) - surface(x, y - E, z), surface(x, y, z + E) - surface(x, y, z - E)).normalize();
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    for (const [a, b] of EDGES) {
      const p = val[id(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))], q = val[id(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))];
      if (p < 0 === q < 0) continue;
      const u = p / (p - q);
      sx += (a & 1) + ((b & 1) - (a & 1)) * u; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * u; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * u; c++;
    }
    if (!c) continue;
    let x = at(i + sx / c, 0), y = at(j + sy / c, 1), z = at(k + sz / c, 2);
    for (let r = 0; r < 3; r++) { const d = surface(x, y, z); grad(x, y, z); x -= g.x * d; y -= g.y * d; z -= g.z * d; }
    grad(x, y, z);
    cellAt[id(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(g.x, g.y, g.z);
  }
  const quad = (a: number, b: number, c: number, d: number, out: boolean) => { if (Math.min(a, b, c, d) < 0) return; idx.push(...(out ? [a, b, c, a, c, d] : [a, c, b, a, d, c])); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const p = val[id(i, j, k)] < 0;
    if (p !== val[id(i + 1, j, k)] < 0) quad(cellAt[id(i, j - 1, k - 1)], cellAt[id(i, j, k - 1)], cellAt[id(i, j, k)], cellAt[id(i, j - 1, k)], p);
    if (p !== val[id(i, j + 1, k)] < 0) quad(cellAt[id(i - 1, j, k - 1)], cellAt[id(i - 1, j, k)], cellAt[id(i, j, k)], cellAt[id(i, j, k - 1)], p);
    if (p !== val[id(i, j, k + 1)] < 0) quad(cellAt[id(i - 1, j - 1, k)], cellAt[id(i, j - 1, k)], cellAt[id(i, j, k)], cellAt[id(i - 1, j, k)], p);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}
const EDGES: Array<[number, number]> = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Bobot tulang tiap titik kulit. Tulang: 0 pergelangan, 1..12 jari telunjuk sampai kelingking, 13..15 jempol. */
function weigh(g: T.BufferGeometry) {
  const p = g.attributes.position, index = new Uint16Array(p.count * 4), weight = new Float32Array(p.count * 4), q = new T.Vector3(), sm = T.MathUtils.smoothstep;
  for (let i = 0; i < p.count; i++) {
    const w = new Float32Array(16);
    let all = 0;
    digits.forEach((d, n) => {
      q.fromBufferAttribute(p, i).applyMatrix4(d.back);
      const thumb = n === 4, [a, b, c] = d.len, r = Math.hypot(q.x, q.y), r0 = thumb ? 0.0142 : 0.0113;
      if (q.z > a + b + c + 0.01 || r > r0 * 3) return;
      // Sebagian pangkal jari dan bantalan jempol masih milik telapak.
      const on = (thumb ? sm(q.z, -0.012, 0.016) : sm(q.z, -0.0085, 0.0085)) * (1 - sm(r, r0 * 1.15, r0 * (thumb ? 2.5 : 1.9)));
      if (on <= 0) return;
      const j1 = sm(q.z, a - 0.007, a + 0.007), j2 = sm(q.z, a + b - 0.006, a + b + 0.006), k = 1 + n * 3;
      w[k] += on * (1 - j1); w[k + 1] += on * j1 * (1 - j2); w[k + 2] += on * j2;
      all += on;
    });
    if (all > 1) for (let k = 1; k < 16; k++) w[k] /= all;
    w[0] = Math.max(0, 1 - all);
    const top = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4), sum = top.reduce((s, k) => s + w[k], 0);
    top.forEach((k, m) => { index[i * 4 + m] = k; weight[i * 4 + m] = w[k] / sum; });
  }
  g.setAttribute('skinIndex', new T.BufferAttribute(index, 4));
  g.setAttribute('skinWeight', new T.BufferAttribute(weight, 4));
  return g;
}
/** Kuku: lempeng tipis yang mengikuti lengkung ujung jari, hampir rata dengan kulitnya. */
function nails() {
  const plate = (d: Digit, r: number, bone: number) => {
    const [a, b, c] = d.len, g = new T.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), p = g.attributes.position, L = a + b + c, n = p.count;
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * r * 0.78, r * (0.45 + 0.56 * y) + 0.0002, L - r * 1.02 + z * r * (z > 0 ? 0.86 : 0.98)); }
    g.deleteAttribute('uv');
    g.applyMatrix4(d.root);
    g.computeVertexNormals();
    g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : bone)), 4));
    g.setAttribute('skinWeight', new T.BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
    return g;
  };
  return mergeGeometries(digits.map((d, i) => plate(d, i === 4 ? THUMB.r[1] : FINGERS[i].r[1], 3 + i * 3)), false)!;
}
/** Tangan kiri = cermin tangan kanan. */
function mirror(g: T.BufferGeometry) {
  const m = g.clone();
  for (const k of ['position', 'normal']) { const a = m.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); }
  const x = m.index!;
  for (let i = 0; i < x.count; i += 3) { const a = x.getX(i); x.setX(i, x.getX(i + 1)); x.setX(i + 1, a); }
  return m;
}
/** Tebal garis tinta di tepi tangan, meter. */
const INK = 0.0014;
const cache: Array<{ fill: T.BufferGeometry; ink: T.BufferGeometry; nail: T.BufferGeometry }[] | undefined> = [];
/** `level` 0 = pemeran, 1 = orang di latar: kulit yang sama dengan titik jauh lebih sedikit. */
const shapes = (level: 0 | 1) => (cache[level] ??= (() => {
  const fill = weigh(skinOf([0.0039, 0.0062][level])), ink = fill.clone(), p = ink.attributes.position, m = ink.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + m.getX(i) * INK, p.getY(i) + m.getY(i) * INK, p.getZ(i) + m.getZ(i) * INK);
  const right = { fill, ink, nail: nails() };
  return [{ fill: mirror(right.fill), ink: mirror(right.ink), nail: mirror(right.nail) }, right];
})());

const qa = new T.Quaternion(), qb = new T.Quaternion();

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
/** Letak ujung jempol dan ujung telunjuk di ruang tangan, untuk mencubit benda tepat di antaranya. `little` = lekuk kelingking, tempat benda atau kelingking lain mengait. */
export function fingertips(sd: 1 | -1, p: HandPose) {
  const q: T.Quaternion[] = [], side = -sd;
  turns(sd, p, (b, r) => { q[b] = r.clone(); });
  const chain = (at: V3, len: V3, first: number) => {
    const o = new T.Vector3(at[0] * side, at[1], at[2]), r = new T.Quaternion();
    for (let k = 0; k < 3; k++) { r.multiply(q[first + k]); o.add(new T.Vector3(0, 0, len[k] - (k === 2 ? 0.006 : 0)).applyQuaternion(r)); }
    return { o, pad: new T.Vector3(0, -1, 0).applyQuaternion(r) };
  };
  const finger = chain(FINGERS[0].at, FINGERS[0].len, 1), thumb = chain(THUMB.at, THUMB.len, 13);
  // Lekuk kelingking: di bawah ruas tengahnya.
  const f = FINGERS[3], r = q[10].clone(), little = new T.Vector3(f.at[0] * side, f.at[1], f.at[2]).add(new T.Vector3(0, 0, f.len[0]).applyQuaternion(r));
  r.multiply(q[11]); little.add(new T.Vector3(0, -f.r[0], f.len[1] * 0.5).applyQuaternion(r));
  return { index: finger.o, thumb: thumb.o, indexPad: finger.pad, thumbPad: thumb.pad, mid: finger.o.clone().lerp(thumb.o, 0.5), little };
}

export class HandModel {
  readonly group = new T.Group();
  readonly fill: T.SkinnedMesh;
  readonly ink: T.SkinnedMesh;
  readonly nail: T.SkinnedMesh;
  private bones: T.Bone[];

  /** `sd` = 1 tangan kiri, −1 tangan kanan. */
  constructor(readonly sd: 1 | -1, skinMat: T.Material, inkMat: T.Material, nailMat: T.Material | null, level: 0 | 1 = 0) {
    const side = -sd, g = shapes(level)[sd === 1 ? 0 : 1], bones = (this.bones = Array.from({ length: 16 }, () => new T.Bone()));
    const chain = (at: V3, len: V3, first: number, turn: T.Quaternion) => {
      bones[0].add(bones[first]);
      bones[first].position.set(at[0] * side, at[1], at[2]);
      bones[first].quaternion.copy(side > 0 ? turn : flip(turn));
      for (let k = 1; k < 3; k++) { bones[first + k - 1].add(bones[first + k]); bones[first + k].position.set(0, 0, len[k - 1]); }
    };
    FINGERS.forEach((f, i) => chain(f.at, f.len, 1 + i * 3, OPEN[i]));
    chain(THUMB.at, THUMB.len, 13, THUMB_REST);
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
