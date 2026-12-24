/**
 * Menumbuhkan pohon dan semak: kerangka dahan, lalu tabung kayu dan kartu ranting berfoto. Meter, akar di (0, 0, 0).
 * Dipakai `bake.mjs`. Bentuk tiap jenis ditulis di `species.mjs`.
 */
import { Vector3 as V } from 'three';

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const GOLDEN = Math.PI * (3 - Math.sqrt(5)), UP = new V(0, 1, 0);
export const mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const across = (d) => (Math.abs(d.y) > 0.94 ? new V(1, 0, 0) : UP.clone()).cross(d).normalize();

/* ───────── kerangka ───────── */

/** Batang utama dari tanah: agak meliuk, menebal di akar. */
function bole({ height, trunk, top = 0.015, wobble = 0.02, lean = 0 }, rnd, steps = 14) {
  const pts = [], radii = [], a = rnd() * 6.28, b = rnd() * 6.28, turn = rnd() * 6.28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, w = wobble * height * t;
    pts.push(new V(w * Math.sin(a + t * 4.1) + lean * height * t * t * Math.cos(turn), height * t, w * Math.sin(b + t * 3.3) + lean * height * t * t * Math.sin(turn)));
    radii.push(mix(trunk, top, t ** 0.9));
  }
  pts[0].set(0, 0, 0);
  return { pts, radii, level: 0 };
}
function along(stem, t) {
  const f = clamp(t) * (stem.pts.length - 1), i = Math.min(stem.pts.length - 2, Math.floor(f)), k = f - i;
  return { at: stem.pts[i].clone().lerp(stem.pts[i + 1], k), dir: stem.pts[i + 1].clone().sub(stem.pts[i]).normalize(), r: mix(stem.radii[i], stem.radii[i + 1], k) };
}

/** Cemara dan pinus: satu batang lurus, dahan melingkar, ranting di kiri kanannya. */
function conifer(o, rnd) {
  const trunk = bole(o, rnd, 16), stems = [trunk], cards = [], H = o.height;
  for (let i = 0; i < o.count; i++) {
    const t = o.clear + (0.985 - o.clear) * ((i + 0.5) / o.count) ** (o.crowd ?? 0.9), crown = (t - o.clear) / (1 - o.clear);
    const from = along(trunk, t), L = H * o.spread * o.profile(crown) * mix(0.74, 1.12, rnd());
    if (L < 0.12) continue;
    const turn = i * GOLDEN + (rnd() - 0.5) * 0.7, out = new V(Math.cos(turn), 0, Math.sin(turn)), rise = Math.tan((o.angle(crown) + (rnd() - 0.5) * 14) * Math.PI / 180);
    const n = 6, pts = [], radii = [], r0 = Math.min(from.r * 0.62, 0.016 * L + 0.012);
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      pts.push(from.at.clone().addScaledVector(out, L * u).add(new V((rnd() - 0.5) * 0.04 * L * u, L * (rise * u - o.sag * u * u + o.lift * u ** 4) + (rnd() - 0.5) * 0.03 * L * u, (rnd() - 0.5) * 0.04 * L * u)));
      radii.push(mix(r0, 0.006, u));
    }
    const limb = { pts, radii, level: 1 };
    stems.push(limb);
    o.foliage(limb, L, crown, cards, rnd, stems);
  }
  // Pucuk.
  for (let i = 0; i < 5; i++) {
    const a = i * GOLDEN, p = along(trunk, 0.965 + 0.007 * i);
    cards.push({ at: p.at, dir: new V(Math.cos(a) * 0.45, 1, Math.sin(a) * 0.45).normalize(), roll: rnd() * 3, size: o.twig * 0.8, tile: o.leaf });
  }
  return { stems, cards };
}

/** Semprotan rata di kiri kanan dahan (cemara). */
export const sprays = ({ size, gap, tile, from = 0.14 }) => (limb, L, crown, cards, rnd) => {
  const n = Math.max(2, Math.round((L * (1 - from)) / gap));
  for (let k = 0; k <= n; k++) {
    const u = from + (1 - from) * (k / n), p = along(limb, u), side = across(p.dir).multiplyScalar(k % 2 ? 1 : -1), open = mix(0.95, 0.35, u) + (rnd() - 0.5) * 0.35;
    const s = Math.min(size, L * 0.75 + 0.18) * mix(1.08, 0.72, u) * mix(0.8, 1.2, rnd());
    for (const flip of k === n ? [0] : [1, -1]) {
      // Sebagian semprotan menggantung, jadi cemaranya rimbun juga dari samping.
      const hang = rnd() < 0.42 ? mix(0.35, 0.95, rnd()) : mix(0.05, 0.25, rnd()), dir = p.dir.clone().multiplyScalar(Math.cos(open)).addScaledVector(side, Math.sin(open) * flip).add(new V(0, -hang, 0)).normalize();
      cards.push({ at: p.at, dir, roll: (rnd() - 0.5) * (hang > 0.3 ? 3.1 : 1.5), size: s, tile, bend: -0.14 });
    }
  }
};
/** Gumpalan jarum di ujung-ujung anak dahan (ponderosa). */
export const tufts = ({ size, tile, twigs = 5 }) => (limb, L, crown, cards, rnd, stems) => {
  const n = Math.max(2, Math.round(twigs * mix(0.6, 1, rnd()) * clamp(L / 2, 0.5, 1.2)));
  for (let k = 0; k < n; k++) {
    const u = k === n - 1 ? 1 : mix(0.34, 0.97, (k + rnd() * 0.6) / n), p = along(limb, u), side = across(p.dir), len = k === n - 1 ? 0 : L * mix(0.16, 0.36, rnd()) * mix(1.15, 0.6, u), way = (k % 2 ? 1 : -1) * mix(0.5, 1.05, rnd());
    const dir = p.dir.clone().multiplyScalar(Math.cos(way)).addScaledVector(side, Math.sin(way)).add(new V(0, mix(0.02, 0.5, rnd()), 0)).normalize(), tip = p.at.clone().addScaledVector(dir, len);
    if (len) stems.push({ pts: [p.at, p.at.clone().lerp(tip, 0.5).add(new V(0, -0.03 * len, 0)), tip], radii: [Math.max(0.008, p.r * 0.6), 0.008, 0.005], level: 2 });
    const m = 7;
    for (let j = 0; j < m; j++) {
      const a = j * GOLDEN + rnd(), tilt = j ? mix(0.35, 1.45, j / (m - 1)) : 0, x = across(dir), y = dir.clone().cross(x), d = dir.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(x, Math.sin(tilt) * Math.cos(a)).addScaledVector(y, Math.sin(tilt) * Math.sin(a)).add(new V(0, 0.22, 0)).normalize();
      cards.push({ at: tip.clone().addScaledVector(dir, -0.12 * size * j / m), dir: d, roll: rnd() * 3.14, size: size * mix(0.78, 1.15, rnd()), tile, bend: 0.1 });
    }
  }
};

/** Pohon daun lebar: dahan tumbuh berebut titik cahaya di dalam tajuk (space colonization), jadi cabangnya wajar. */
function broadleaf(o, rnd) {
  const nodes = [], add = (p, parent) => (nodes.push({ p, parent, kids: 0 }), nodes.length - 1);
  // Batang (atau beberapa, untuk semak) sampai ke dalam tajuk.
  for (let s = 0; s < (o.shoots ?? 1); s++) {
    const a = (s / (o.shoots ?? 1)) * 6.28 + rnd(), tilt = o.shoots ? mix(0.25, 0.8, rnd()) : 0, stem = bole({ height: o.stem * (o.shoots ? mix(0.7, 1.1, rnd()) : 1), trunk: 1, wobble: o.wobble ?? 0.03, lean: o.lean ?? 0 }, rnd, Math.max(2, Math.round(o.stem / o.step)));
    let last = -1;
    for (const p of stem.pts) last = add(new V(p.x + Math.cos(a) * Math.sin(tilt) * p.y, p.y * Math.cos(tilt), p.z + Math.sin(a) * Math.sin(tilt) * p.y), last);
  }
  // Titik cahaya: tajuk dari beberapa gumpalan, supaya siluetnya bergelombang dan ada celahnya.
  const lobes = o.lobes(rnd), total = lobes.reduce((s, l) => s + l.w, 0), light = [];
  while (light.length < o.light) {
    let pick = rnd() * total;
    const l = lobes.find((q) => (pick -= q.w) <= 0) ?? lobes[0], z = rnd() * 2 - 1, a = rnd() * 6.28, r = rnd() ** 0.42, f = Math.sqrt(1 - z * z);
    const p = new V(l.x + l.r * r * f * Math.cos(a), l.y + l.h * r * z, l.z + l.r * r * f * Math.sin(a));
    if (p.y > (o.floor ?? 0)) light.push(p);
  }
  const reach2 = (o.reach ?? 99) ** 2, kill2 = o.kill ** 2, pull = new Map(), d = new V();
  for (let round = 0; round < 90 && light.length; round++) {
    pull.clear();
    for (let i = light.length - 1; i >= 0; i--) {
      let best = -1, near = reach2;
      for (let n = 0; n < nodes.length; n++) {
        const q = nodes[n].p.distanceToSquared(light[i]);
        if (q < near) (near = q), (best = n);
      }
      if (near < kill2) light.splice(i, 1);
      else if (best >= 0) (pull.get(best) ?? pull.set(best, new V()).get(best)).add(d.copy(light[i]).sub(nodes[best].p).normalize());
    }
    const before = nodes.length;
    for (const [n, sum] of pull) {
      const from = nodes[n], back = from.parent >= 0 ? from.p.clone().sub(nodes[from.parent].p).normalize() : UP;
      const go = sum.normalize().addScaledVector(back, o.stiff ?? 0.45).add(new V((rnd() - 0.5) * o.twist, (rnd() - 0.5) * o.twist + (o.up ?? 0.08), (rnd() - 0.5) * o.twist)).normalize(), p = from.p.clone().addScaledVector(go, o.step);
      if (from.kids > 2 || nodes.some((q, i) => i > before - 400 && q.p.distanceToSquared(p) < (o.step * 0.42) ** 2)) continue;
      from.kids++;
      add(p, n);
    }
    if (nodes.length === before) break;
  }
  // Tebal dahan = gabungan semua ujung di atasnya.
  const tips = new Float64Array(nodes.length), main = new Int32Array(nodes.length).fill(-1);
  for (let i = nodes.length - 1; i >= 0; i--) {
    if (!tips[i]) tips[i] = 1;
    const { parent } = nodes[i];
    if (parent < 0) continue;
    tips[parent] += tips[i];
    if (main[parent] < 0 || tips[i] > tips[main[parent]]) main[parent] = i;
  }
  const most = Math.max(...nodes.map((n, i) => (n.parent < 0 ? tips[i] : 0))), power = Math.log(o.trunk / o.twigR) / Math.log(most), thinner = (i) => 1 - (o.taper ?? 0) * Math.min(1, nodes[i].p.y / o.top) ** 1.6 * (tips[i] > most * 0.04 ? 1 : 0), radius = (i) => o.twigR * tips[i] ** power * thinner(i);
  for (let k = 0; k < 3; k++) for (let i = 0; i < nodes.length; i++) {
    const { parent } = nodes[i];
    if (parent >= 0 && main[i] >= 0) nodes[i].p.lerp(d.copy(nodes[parent].p).add(nodes[main[i]].p).multiplyScalar(0.5), 0.5);
  }
  const stems = [], cards = [];
  nodes.forEach((n, i) => {
    if (n.parent >= 0 && main[n.parent] === i) return;
    const pts = [], radii = [];
    if (n.parent >= 0) (pts.push(nodes[n.parent].p), radii.push(Math.min(radius(n.parent) * 0.8, radius(i) * 1.12)));
    for (let k = i; k >= 0; k = main[k]) (pts.push(nodes[k].p), radii.push(radius(k)));
    if (pts.length > 1) stems.push({ pts, radii, level: tips[i] > most * 0.3 ? 0 : tips[i] > 14 ? 1 : 2 });
  });
  // Ranting berdaun di ujung dan di dahan muda.
  nodes.forEach((n, i) => {
    if (n.parent < 0 || tips[i] > (o.leafy ?? 4) || n.p.y < (o.floor ?? 0) * 0.8) return;
    const dir = n.p.clone().sub(nodes[n.parent].p).normalize(), end = main[i] < 0, m = Math.round((end ? o.fan : o.fan * 0.45) + rnd() * 0.6), x = across(dir), y = dir.clone().cross(x), spin = rnd() * 6.28;
    for (let j = 0; j < m; j++) {
      const a = spin + j * GOLDEN, tilt = end && !j ? 0.1 : mix(0.55, 1.35, rnd()), q = dir.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(x, Math.sin(tilt) * Math.cos(a)).addScaledVector(y, Math.sin(tilt) * Math.sin(a)).add(new V(0, o.hang ?? -0.12, 0)).normalize();
      cards.push({ at: n.p.clone(), dir: q, roll: rnd() * 3.14, size: o.twig * mix(0.72, 1.25, rnd()), tile: Array.isArray(o.leaf) ? o.leaf[Math.floor(rnd() * o.leaf.length)] : o.leaf, bend: o.bend ?? -0.1 });
    }
    if (o.moss && rnd() < o.moss) cards.push({ at: n.p.clone(), dir: new V((rnd() - 0.5) * 0.12, -1, (rnd() - 0.5) * 0.12).normalize(), roll: rnd() * 3.14, size: mix(0.8, 2.1, rnd()) * (o.mossSize ?? 1), tile: 'moss', still: true });
  });
  return { stems, cards };
}

/* ───────── gelap di dalam tajuk ───────── */

/** Seberapa banyak langit yang terlihat dari sebuah titik, dihitung dari kerapatan daun di kisi kubus. */
export function shader(cards) {
  const box = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity }, mid = (c) => c.at.clone().addScaledVector(c.dir, c.size * 0.5);
  for (const c of cards) {
    const p = mid(c);
    for (const k of ['x', 'y', 'z']) (box[k + '0'] = Math.min(box[k + '0'], p[k] - c.size)), (box[k + '1'] = Math.max(box[k + '1'], p[k] + c.size));
  }
  const N = 22, cell = Math.max(box.x1 - box.x0, box.y1 - box.y0, box.z1 - box.z0) / N, grid = new Float32Array(N ** 3), at = (p) => {
    const i = Math.floor((p.x - box.x0) / cell), j = Math.floor((p.y - box.y0) / cell), k = Math.floor((p.z - box.z0) / cell);
    return i < 0 || j < 0 || k < 0 || i >= N || j >= N || k >= N ? -1 : (i * N + j) * N + k;
  };
  for (const c of cards) for (const f of [0.2, 0.5, 0.8]) {
    const g = at(c.at.clone().addScaledVector(c.dir, c.size * f));
    if (g >= 0) grid[g] += (0.3 * c.size * c.size * 0.45) / (3 * cell * cell);
  }
  const ways = [];
  for (let i = 0; i < 20; i++) {
    const y = mix(0.98, -0.25, i / 19), f = Math.sqrt(Math.max(0, 1 - y * y));
    ways.push([new V(Math.cos(i * GOLDEN) * f, y, Math.sin(i * GOLDEN) * f), 0.35 + Math.max(0, y)]);
  }
  const sum = ways.reduce((s, w) => s + w[1], 0), q = new V();
  return (p) => {
    let open = 0;
    for (const [w, k] of ways) {
      let thick = 0;
      for (let s = 0.7; s < 9; s++) {
        const g = at(q.copy(p).addScaledVector(w, s * cell));
        if (g < 0) break;
        thick += grid[g];
      }
      open += k * Math.exp(-1.5 * thick);
    }
    return open / sum;
  };
}

/* ───────── permukaan ───────── */

export const mesh = () => ({ position: [], normal: [], uv: [], color: [], index: [] });
export const put = (m, p, n, u, v, r, g, b, a) => (m.position.push(p.x, p.y, p.z), m.normal.push(n.x, n.y, n.z), m.uv.push(u, v), m.color.push(r, g, b, a), m.position.length / 3 - 1);

/** Tabung dahan. `near` = versi dekat; versi sedang memakai sisi dan ruas lebih sedikit. */
export function wood(tree, o, near, sky) {
  const out = mesh(), H = o.height ?? o.top, thin = near ? o.thinNear ?? 0 : o.thin ?? 0.022, tile = o.barkTile ?? 0.9, n = new V(), c = new V();
  for (const stem of tree.stems) {
    let { pts, radii } = stem;
    if (Math.max(...radii) < thin) continue;
    if (!near) {
      const keep = pts.map((_, i) => i === 0 || i === pts.length - 1 || i % 3 === 0);
      (radii = radii.filter((_, i) => keep[i])), (pts = pts.filter((_, i) => keep[i]));
    }
    const big = radii[0], base = big > 0.012 && (stem === tree.stems[0] || pts[0].y < 0.02), sides = Math.max(3, Math.round((near ? 1 : 0.6) * (base ? 14 : big > 0.09 ? 9 : big > 0.04 ? 6 : big > 0.015 ? 4 : 3))), round = Math.max(1, Math.round((6.28 * big) / tile));
    // Lebih banyak ruas di akar, tempat batangnya melebar.
    if (base && near) {
      const p1 = pts[1], r1 = radii[1];
      pts = [pts[0], ...[0.04, 0.1, 0.2, 0.4, 0.7].map((k) => pts[0].clone().lerp(p1, k)), ...pts.slice(1)];
      radii = [radii[0], ...[0.04, 0.1, 0.2, 0.4, 0.7].map((k) => mix(radii[0], r1, k)), ...radii.slice(1)];
    }
    let side = null, run = 0;
    const first = out.position.length / 3, phase = pts[0].x * 7 + pts[0].z * 5;
    pts.forEach((p, i) => {
      const dir = (i < pts.length - 1 ? pts[i + 1].clone().sub(p) : p.clone().sub(pts[i - 1])).normalize();
      if (i && i < pts.length - 1) dir.add(p.clone().sub(pts[i - 1]).normalize()).normalize();
      side = side ? side.addScaledVector(dir, -side.dot(dir)).normalize() : across(dir);
      const up = dir.clone().cross(side);
      if (i) run += p.distanceTo(pts[i - 1]);
      const flare = base ? (o.flare ?? 0.5) * Math.exp(-p.y / (big * (o.flareUp ?? 1.6))) : 0, ribs = base ? (o.ribs ?? 0.16) * Math.exp(-p.y / (big * (o.flareUp ?? 1.6) * 1.3)) : 0;
      const loose = base ? 0 : clamp(Math.hypot(p.x, p.z) / (0.32 * H)) * 0.8, light = sky ? mix(0.42, 1, sky(p)) : 1;
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * 6.2832, r = radii[i] * (1 + flare + ribs * Math.cos(a * (o.ribCount ?? 5) + phase));
        n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
        c.copy(p).addScaledVector(n, r);
        if (base && i === 0) c.y = Math.min(c.y, 0) - 0.25;
        put(out, c, n, (j / sides) * round, run / tile, light, light, light, loose);
      }
    });
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < sides; j++) {
      const a = first + i * (sides + 1) + j, b = a + sides + 1;
      out.index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return out;
}

/**
 * Kartu ranting. `every` > 1: satu kartu lebih besar mewakili beberapa.
 * Kartu boleh punya `face` (bidangnya menghadap ke situ, misalnya bunga) dan `n` (arah cahaya, misalnya sisi pagar tanaman).
 */
export function leaves(tree, o, atlas, every, sky, rnd) {
  const out = mesh(), H = o.height ?? o.top, near = every === 1, grow = near ? 1 : every ** 0.5 * 0.94, face = new V(), side = new V(), n = new V(), p = new V(), q = new V();
  const list = tree.cards.filter((c, i) => (c.still ? near || i % 3 === 0 : i % every === 0)), heart = new V(), size = new V();
  for (const c of tree.cards) heart.add(c.at);
  heart.multiplyScalar(1 / tree.cards.length);
  for (const c of tree.cards) size.max(q.copy(c.at).sub(heart).set(Math.abs(q.x), Math.abs(q.y), Math.abs(q.z)));
  for (const c of list) {
    // Yang menjulur ke bawah tidak ikut dibesarkan penuh, supaya tidak menggantung lepas dari tajuknya.
    const { u0, v0, u1, v1, ratio, stem = 0.5 } = atlas[c.tile], len = c.size * (c.still ? 1 : mix(grow, Math.min(grow, 1.1), clamp(-c.dir.y * 1.6))), wide = len * ratio;
    if (c.face) side.copy(c.dir).cross(c.face).normalize();
    else side.copy(across(c.dir)).applyAxisAngle(c.dir, c.roll);
    face.copy(side).cross(c.dir).normalize();
    const rows = near ? 2 : 1, first = out.position.length / 3, mood = 0.9 + rnd() * 0.2, warm = rnd() * 0.1 - 0.05;
    for (let i = 0; i <= rows; i++) {
      const f = i / rows, sag = (c.bend ?? 0) * len * f * f;
      for (const s of [0, 1]) {
        p.copy(c.at).addScaledVector(c.dir, len * f).addScaledVector(side, (s - stem) * wide).addScaledVector(UP, sag);
        // Arah hadap mengikuti bentuk tajuk, bukan kartunya: cahayanya halus seperti gumpalan daun.
        if (c.n) n.copy(c.n).multiplyScalar(1.4);
        else if (o.axis) n.set(p.x, 0, p.z).normalize().multiplyScalar(1).add(q.set(0, 0.42, 0));
        else n.copy(p).sub(heart).divide(size).add(q.set(0, 0.25, 0));
        n.normalize().addScaledVector(face, (n.dot(face) < 0 ? -1 : 1) * 0.38).normalize();
        const open = sky(p), tone = c.still ? mix(0.6, 1, open) : mix(o.deep ?? 0.34, 1.06, open ** 0.8) * mood;
        put(out, p, n, s ? u1 : u0, mix(v0, v1, f), clamp(tone * (1 + warm)), clamp(tone), clamp(tone * (1 - warm)), clamp((0.35 + 0.65 * f) * (o.calm ?? 1)));
      }
    }
    for (let i = 0; i < rows; i++) {
      const a = first + i * 2;
      out.index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  return out;
}

/** Satu pohon: `near` dan `mid`, masing-masing kayu dan daun. */
export function grow(o, atlas, seed, form = 0) {
  if (o.make) return o.make(o, atlas, seed, form);
  const rnd = random(seed), tree = (o.kind === 'conifer' ? conifer : broadleaf)(o, rnd), sky = shader(tree.cards);
  return {
    near: { wood: wood(tree, o, true, sky), leaf: leaves(tree, o, atlas, 1, sky, rnd) },
    mid: { wood: wood(tree, o, false, sky), leaf: leaves(tree, o, atlas, o.every ?? 4, sky, rnd) },
  };
}
