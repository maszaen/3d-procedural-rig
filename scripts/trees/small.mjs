/** Tanaman kecil dan yang tidak bercabang seperti pohon: kaktus, pagar tanaman, bunga, alang-alang, teratai, kayu tumbang. */
import { Vector3 as V } from 'three';
import { clamp, GOLDEN, leaves, mesh, mix, put, random, shader, UP, wood } from './grow.mjs';

const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lean = (a, up) => new V(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up));
/** Tanaman dari kartu saja, dengan atau tanpa batang tipis. */
const dress = (cards, stems, o, atlas, rnd, { every = 3, thin = 0.02 } = {}) => {
  const sky = shader(cards), tree = { cards, stems }, own = { top: 1, flare: 0, ribs: 0, barkTile: 0.3, thin, ...o };
  return {
    near: { wood: wood(tree, own, true, sky), leaf: leaves(tree, own, atlas, 1, sky, rnd) },
    mid: { wood: wood(tree, own, false, sky), leaf: leaves(tree, own, atlas, every, sky, rnd) },
  };
};

/* ───────── kaktus ───────── */

/**
 * Tabung berusuk sepanjang `path` (titik dan jari-jari), ujungnya membulat. `ribs` harus kelipatan 4, sama dengan fotonya.
 * Duri menonjol di puncak rusuk.
 */
function column(m, spines, tile, path, ribs, deep, per, rings, dark) {
  const list = [], n = new V(), c = new V(), q = new V(), sides = ribs * per;
  // Ruas rata sepanjang jalur, lalu kubah di ujungnya.
  const far = [0];
  for (let i = 1; i < path.length; i++) far.push(far[i - 1] + path[i].p.distanceTo(path[i - 1].p));
  const at = (d) => { let i = 1; while (i < path.length - 1 && far[i] < d) i++; const k = clamp((d - far[i - 1]) / (far[i] - far[i - 1])); return { p: path[i - 1].p.clone().lerp(path[i].p, k), r: mix(path[i - 1].r, path[i].r, k) }; };
  const len = far.at(-1), tip = at(len), end = path.at(-1).p.clone().sub(path.at(-2).p).normalize();
  for (let i = 0; i <= rings; i++) list.push({ ...at((len * i) / rings), d: (len * i) / rings });
  const dome = per > 2 ? 5 : 2;
  for (let i = 1; i <= dome; i++) { const a = (i / dome) * 1.5; list.push({ p: tip.p.clone().addScaledVector(end, Math.sin(a) * tip.r * 0.95), r: tip.r * Math.cos(a), d: len + a * tip.r }); }
  let side = null;
  const first = m.position.length / 3;
  list.forEach((s, i) => {
    const a = list[Math.max(0, i - 1)].p, b = list[Math.min(list.length - 1, i + 1)].p, dir = (i > rings ? end.clone() : b.clone().sub(a)).normalize();
    side = side ? side.addScaledVector(dir, -side.dot(dir)).normalize() : (Math.abs(dir.y) > 0.9 ? new V(1, 0, 0) : new V(0, 1, 0)).cross(dir).normalize();
    const up = dir.clone().cross(side), out = (list[Math.max(0, i - 1)].r - list[Math.min(list.length - 1, i + 1)].r) / Math.max(1e-3, a.distanceTo(b)), depth = deep * clamp(s.r / tip.r + 0.2);
    // Puncak rusuk tumpul, lekuknya tajam.
    const shape = (t) => 1 - depth * (0.5 - 0.5 * Math.cos(ribs * t)) ** 1.4;
    for (let j = 0; j <= sides; j++) {
      const t = (j / sides) * 6.28319, r = s.r * shape(t), slope = (shape(t + 0.01) - shape(t - 0.01)) / 0.02, cos = Math.cos(t), sin = Math.sin(t);
      n.copy(side).multiplyScalar(cos + slope * sin).addScaledVector(up, sin - slope * cos).normalize().addScaledVector(dir, out).normalize();
      c.copy(s.p).addScaledVector(side, r * cos).addScaledVector(up, r * sin);
      const ridge = 0.5 + 0.5 * Math.cos(ribs * t), light = mix(0.42, 1, ridge ** 0.7) * dark(c);
      put(m, c, n, (j / sides) * (ribs / 4), s.d, light, light, light, 0);
      if (!spines || j === sides || j % per || i >= list.length - 1) continue;
      // Selembar duri tegak lurus permukaan, sepanjang ruas ini.
      const next = list[i + 1], base = spines.position.length / 3, v0 = (s.d + j * 0.37) % 1, tall = Math.min(0.9, next.d - s.d);
      q.copy(side).multiplyScalar(cos).addScaledVector(up, sin);
      for (const [f, o] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
        const h = f ? next : s;
        c.copy(h.p).addScaledVector(q, h.r * 0.985 + o * 0.036);
        const v = mix(tile.v0, tile.v1, Math.min(1, v0 * (1 - tall) + f * tall));
        put(spines, c, q, o ? tile.u1 : tile.u0, v, 1, 0.98, 0.92, 0);
      }
      spines.index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
  });
  for (let i = 0; i < list.length - 1; i++) for (let j = 0; j < sides; j++) {
    const a = first + i * (sides + 1) + j, b = a + sides + 1;
    m.index.push(a, a + 1, b, b, a + 1, b + 1);
  }
}
/** Saguaro: batang berusuk, lengan melengkung ke atas. Yang muda pendek gemuk tanpa lengan. */
export function cactus(o, atlas, seed, form) {
  const rnd = random(seed), arms = o.arms[form], H = o.heights[form], R = o.trunk[form], turn = rnd() * 6.28, sway = rnd() * 6.28;
  const mid = (t) => new V(Math.cos(sway) * 0.05 * Math.sin(t * 3), H * t, Math.sin(sway) * 0.05 * Math.sin(t * 3)), paths = [];
  const thick = (t) => R * (0.8 + 0.2 * ease(0, 0.3, t)) * (1 - 0.14 * ease(0.55, 1, t));
  paths.push({ ribs: 16, path: Array.from({ length: 11 }, (_, i) => { const t = i / 10; return { p: i ? mid(t * (1 - R / H)) : new V(0, -0.25, 0), r: thick(t) }; }) });
  for (let i = 0; i < arms; i++) {
    // Lengan keluar mendatar, membelok, lalu tegak.
    const a = turn + i * Math.PI + (rnd() - 0.5) * 0.7, y0 = H * mix(0.36, 0.56, (i + rnd() * 0.6) / arms), out = new V(Math.cos(a), 0, Math.sin(a)), reach = mix(0.56, 0.7, rnd()), tall = H * mix(0.24, 0.4, rnd()), r = R * mix(0.6, 0.72, rnd()), bend = 0.3, pts = [], from = mid(y0 / H);
    for (const d of [0.02, R * 0.7, reach - bend]) pts.push({ p: from.clone().addScaledVector(out, d), r: r * (d < R ? 0.72 : 0.86) });
    for (let k = 1; k <= 5; k++) { const t = (k / 5) * 1.5708; pts.push({ p: from.clone().addScaledVector(out, reach - bend + Math.sin(t) * bend).add(new V(0, (1 - Math.cos(t)) * bend, 0)), r: r * mix(0.86, 1, k / 5) }); }
    for (let k = 1; k <= 4; k++) pts.push({ p: from.clone().addScaledVector(out, reach + 0.03 * Math.sin(k)).add(new V(0, bend + (tall * k) / 4, 0)), r: r * mix(1, 0.88, k / 4) });
    paths.push({ ribs: 12, path: pts });
  }
  const dark = (p) => mix(0.55, 1, ease(-0.1, 0.5, p.y)), build = (per, share, sharp) => {
    const m = mesh(), s = mesh();
    paths.forEach(({ ribs, path }, i) => column(m, sharp ? s : null, atlas.spines, path, ribs, 0.19, per, Math.round((i ? 9 : 12) * share), dark));
    return { wood: m, leaf: s };
  };
  return { near: build(4, 1, true), mid: build(2, 0.5, false) };
}

/* ───────── pagar tanaman ───────── */

/** Sepotong pagar tanaman yang dipangkas, panjang 1 m di sumbu x. Dijajarkan, jadi ujungnya bertemu potongan berikutnya. */
export function hedge(o, atlas, seed) {
  const rnd = random(seed), H = o.tall - 0.05, D = o.thick / 2 - 0.05, cards = [];
  const face = (n, make, count) => {
    for (let i = 0; i < count; i++) {
      const at = make(rnd(), rnd()), dir = n.clone().multiplyScalar(mix(0.25, 1.1, rnd())).add(new V(rnd() - 0.5, rnd() * 0.9 - 0.2, rnd() - 0.5).multiplyScalar(1.5)).normalize(), size = o.leafSize * mix(0.75, 1.2, rnd());
      // Dipangkas rata: ujung daunnya yang sampai di permukaan.
      cards.push({ at: at.addScaledVector(dir, -size * 0.62), dir, roll: rnd() * 3.14, size, tile: o.leaf[Math.floor(rnd() * o.leaf.length)], n: n.clone(), bend: -0.05 });
    }
  };
  const bump = (x, k) => 0.022 * Math.sin(x * 6.28 + k) + (rnd() - 0.5) * 0.04;
  for (const s of [-1, 1]) face(new V(0, 0.12, s), (u, v) => new V(u - 0.5, 0.05 + v ** 0.85 * H, s * (D + bump(u, v * 9))), 330);
  face(new V(0, 1, 0), (u, v) => new V(u - 0.5, H + bump(u, v * 7), (v - 0.5) * 2 * D), 300);
  for (const s of [-1, 1]) face(new V(s, 0.1, 0), (u, v) => new V(s * 0.5, 0.05 + v * H, (u - 0.5) * 2 * D), 110);
  // Inti gelap di dalamnya, supaya tidak tembus pandang.
  const core = mesh(), w = 0.5, h = H - 0.09, d = D - 0.09;
  for (const [n, a, b] of [[[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[-1, 0, 0], [0, 0, -1], [0, 1, 0]], [[0, 0, 1], [-1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]]].map((r) => r.map((v) => new V(...v)))) {
    const base = core.position.length / 3;
    for (const [s, t] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const p = n.clone().addScaledVector(a, -s).addScaledVector(b, t);
      put(core, new V(p.x * w, (p.y * 0.5 + 0.5) * h, p.z * d), n, s, t, 0.5, 0.78, 0.34, 0);
    }
    core.index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  const sky = (p) => mix(0.35, 1, clamp(p.y / H)) * mix(0.55, 1, clamp(Math.max(Math.abs(p.z) / D, p.y / H) * 1.4 - 0.4)), own = { ...o, top: 1 };
  return { near: { wood: core, leaf: leaves({ cards }, own, atlas, 1, sky, rnd) }, mid: { wood: core, leaf: leaves({ cards }, own, atlas, 7, sky, rnd) } };
}

/* ───────── bunga dan rumput ───────── */

/** Rumpun bunga: daun rapat di bawah, kuntum di ujung tangkai tipis. */
export function flowers(o, atlas, seed) {
  const rnd = random(seed), leavesOf = [], blooms = [], stems = [];
  for (let i = 0; i < 64; i++) {
    const a = i * GOLDEN + rnd() * 0.5, u = Math.sqrt((i + 0.5) / 64), up = mix(1.35, 0.5, u) + (rnd() - 0.5) * 0.35;
    leavesOf.push({ at: new V(Math.cos(a) * u * 0.17, 0, Math.sin(a) * u * 0.17), dir: lean(a, up), roll: rnd() * 3.14, size: mix(0.42, 0.27, u) * mix(0.8, 1.1, rnd()), tile: 'sprig', bend: -0.16 });
  }
  for (let i = 0; i < o.blooms; i++) {
    const a = i * GOLDEN + 1, u = Math.sqrt((i + 0.5) / o.blooms), h = mix(0.42, 0.24, u ** 1.7) * mix(0.9, 1.08, rnd()), p = new V(Math.cos(a) * u * 0.29, h, Math.sin(a) * u * 0.29), face = lean(a + (rnd() - 0.5) * 0.8, mix(1.35, 0.6, u) + (rnd() - 0.5) * 0.4), size = o.size * mix(0.78, 1.15, rnd());
    const dir = new V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(face).normalize();
    blooms.push({ at: p.clone().addScaledVector(dir, -size / 2), dir, face, n: face.clone().add(UP), roll: 0, size, tile: o.leaf });
    const foot = new V(p.x * 0.3, 0, p.z * 0.3);
    stems.push({ pts: [foot, foot.clone().lerp(p, 0.55).add(new V(0, 0.03, 0)), p.clone().addScaledVector(face, -0.004)], radii: [0.0035, 0.003, 0.0024], level: 2 });
  }
  const cards = [...leavesOf, ...blooms], sky = shader(leavesOf), own = { top: 1, flare: 0, ribs: 0, barkTile: 0.3, thin: 1, ...o }, part = (every, list) => leaves({ cards: list }, own, atlas, every, sky, rnd);
  // Kuntumnya tetap banyak di versi sedang: itu yang dilihat orang.
  const join = (a, b) => { const k = a.position.length / 3; for (const f of ['position', 'normal', 'uv', 'color']) a[f].push(...b[f]); a.index.push(...b.index.map((i) => i + k)); return a; };
  return {
    near: { wood: wood({ stems }, own, true, sky), leaf: join(part(1, leavesOf), part(1, blooms)) },
    mid: { wood: mesh(), leaf: join(part(3, leavesOf), part(2, blooms)) },
  };
}

/** Rumpun tegak: alang-alang, gandum, rumput tinggi. */
export function tuft(o, atlas, seed) {
  const rnd = random(seed), cards = [];
  for (let i = 0; i < o.count; i++) {
    const a = i * GOLDEN + rnd() * 0.4, u = Math.sqrt((i + 0.3) / o.count), tile = o.leaf[i % o.leaf.length], face = lean(a, 0.12);
    const dir = UP.clone().addScaledVector(new V(Math.cos(a), 0, Math.sin(a)), o.lean * u * mix(0.6, 1.3, rnd())).normalize();
    cards.push({ at: new V(Math.cos(a) * u * o.spread, -0.02, Math.sin(a) * u * o.spread), dir, face, n: face.clone().add(UP), roll: 0, size: o.tall * (tile === 'grass' ? 0.62 : 1) * mix(0.8, 1.06, rnd()), tile, bend: -0.03 });
  }
  return dress(cards, [], { deep: 0.5, ...o }, atlas, rnd, { every: 3 });
}

/** Sayur berdaun lebar di ladang: daun melingkar dari pangkalnya. */
export function rosette(o, atlas, seed) {
  const rnd = random(seed), cards = [];
  for (let i = 0; i < o.count; i++) {
    const a = i * GOLDEN + rnd() * 0.3, u = i / o.count;
    cards.push({ at: new V(Math.cos(a) * 0.03, 0.01, Math.sin(a) * 0.03), dir: lean(a, mix(1.35, 0.3, u)), roll: (rnd() - 0.5) * 1.2, size: o.tall * mix(0.95, 1.1, rnd()) * mix(1, 0.86, u), tile: o.leaf[i % o.leaf.length], bend: -0.22 * u });
  }
  return dress(cards, [], { deep: 0.42, ...o }, atlas, rnd, { every: 3 });
}

/** Daun teratai mengapung: satu besar (jari-jari 0,45 m), dua kecil, dan sekuntum bunga. */
export function lily(o, atlas, seed, form) {
  const rnd = random(seed), cards = [], a0 = rnd() * 6.28, flat = (x, y, z, r, tile, face = UP.clone()) => {
    const dir = new V(Math.cos(rnd() * 6.28), 0, Math.sin(rnd() * 6.28)).addScaledVector(face, 0);
    dir.addScaledVector(face, -dir.dot(face)).normalize();
    cards.push({ at: new V(x, y, z).addScaledVector(dir, -r), dir, face, n: face.clone().add(UP), roll: 0, size: r * 2, tile });
  };
  flat(0, 0.012, 0, 0.45, 'pad');
  flat(Math.cos(a0) * 0.62, 0.008, Math.sin(a0) * 0.62, 0.25, 'pad');
  flat(Math.cos(a0 + 1.4) * 0.66, 0.006, Math.sin(a0 + 1.4) * 0.66, 0.19, 'pad');
  // Bunga putih berlapis: tiga lingkar kelopak yang makin tegak.
  if (form) for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) flat(0.12, 0.05 + k * 0.022, -0.1, 0.11 - k * 0.022, 'daisy', lean(i * 1.57 + k, 1.45 - k * 0.12));
  return dress(cards, [], { deep: 0.9, ...o }, atlas, rnd, { every: 1 });
}

/* ───────── kayu ───────── */

/** Akar napas cypress: tonggak kecil berpangkal lebar, ujungnya tumpul. */
export function knee(o, atlas, seed) {
  const rnd = random(seed), H = o.tall, R = 0.1, tip = new V((rnd() - 0.5) * 0.08, H, (rnd() - 0.5) * 0.08), pts = [], radii = [];
  for (const t of [0, 0.2, 0.45, 0.7, 0.88, 0.97, 1]) (pts.push(tip.clone().multiplyScalar(t).add(new V(0.02 * Math.sin(t * 7), 0, 0.02 * Math.cos(t * 5) - 0.02))), radii.push(R * (t > 0.85 ? Math.sqrt(1 - ((t - 0.85) / 0.151) ** 2) * 0.52 : mix(1, 0.52, t / 0.85))));
  const tree = { stems: [{ pts, radii, level: 0 }] }, own = { top: H, flare: 0.7, flareUp: 1.1, ribs: 0.26, ribCount: 5, barkTile: 0.5, thin: 0, ...o };
  return { near: { wood: wood(tree, own, true), leaf: mesh() }, mid: { wood: wood(tree, own, false), leaf: mesh() } };
}

/** Batang kayu rebah sepanjang 2 m di sumbu x, garis tengah `tall`, kedua ujungnya digergaji. */
export function log(o, atlas, seed) {
  const rnd = random(seed), R = o.tall / 2, build = (sides, rows) => {
    const bark = mesh(), ends = mesh(), n = new V(), c = new V(), knots = Array.from({ length: 5 }, () => [rnd(), rnd() * 6.28, mix(0.03, 0.09, rnd())]);
    const r = (u, a) => { let k = 1 + 0.045 * Math.sin(a * 3 + u * 5) + 0.03 * Math.sin(a * 5 - u * 9); for (const [ku, ka, kh] of knots) { const da = Math.atan2(Math.sin(a - ka), Math.cos(a - ka)); k += kh * Math.exp(-((u - ku) ** 2) * 160 - da * da * 5); } return R * k * mix(1.03, 0.94, u); };
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= sides; j++) {
      const u = i / rows, a = (j / sides) * 6.28319;
      n.set(0, Math.cos(a), Math.sin(a));
      c.set((u - 0.5) * 2, R, 0).addScaledVector(n, r(u, a));
      const light = mix(0.42, 1, ease(-1, 0.3, n.y));
      put(bark, c, n, (j / sides) * Math.max(1, Math.round((6.28 * R) / 0.7)), u * 2.4, light, light, light, 0);
      if (i && j < sides) { const b = i * (sides + 1) + j, d = b - sides - 1; bark.index.push(d, d + 1, b, b, d + 1, b + 1); }
    }
    for (const s of [-1, 1]) {
      const t = atlas.rings, base = ends.position.length / 3, um = (t.u0 + t.u1) / 2, vm = (t.v0 + t.v1) / 2, hu = (t.u1 - t.u0) / 2, hv = (t.v1 - t.v0) / 2;
      n.set(s, 0, 0);
      put(ends, c.set(s * 0.995, R, 0), n, um, vm, 0.94, 0.94, 0.94, 0);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * 6.28319, q = r(s < 0 ? 0 : 1, a), light = mix(0.6, 0.96, ease(-1, 0.4, Math.cos(a)));
        put(ends, c.set(s, R + Math.cos(a) * q, Math.sin(a) * q), n, um + Math.cos(a) * hu * 0.96, vm + Math.sin(a) * hv * 0.96, light, light, light, 0);
        if (j < sides) ends.index.push(base, base + 1 + j + (s > 0 ? 0 : 1), base + 1 + j + (s > 0 ? 1 : 0));
      }
    }
    return { wood: bark, leaf: ends };
  };
  return { near: build(20, 14), mid: build(9, 3) };
}
