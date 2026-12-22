import {
  at,
  crossings,
  gate,
  gateYaw,
  elbow,
  haul,
  inlet,
  links,
  pipeline,
  ponds,
  river,
  roads,
  segment,
  signedDistance,
  sump,
  type UV,
} from './plan';
import { mineGround } from '../goldMine';

// One height lattice for rendering, navigation and object placement. Each cell is 0.5 m.
export const N = 1152,
  margin = 144;
export const westMargin = 432;
export const width = N + westMargin - margin;
const side = width + 1;
export function noise(x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z);
  const a = x - i,
    b = z - j,
    s = a * a * (3 - 2 * a),
    t = b * b * (3 - 2 * b);
  function h(u: number, v: number) {
    let m = Math.imul(u, 1597334677) ^ Math.imul(v, 3812015801);
    m = Math.imul(m ^ (m >>> 16), 2246822507);
    return ((m ^ (m >>> 13)) >>> 0) / 4294967296;
  }
  return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t;
}
export function ease(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
export const index = (u: number, v: number) => (v + margin) * side + u + westMargin;
const clamp = (x: number, extra = margin) => Math.min(N - margin, Math.max(-extra, x));
function makeField() {
  const height = new Float32Array(side * (N + 1)),
    bank = new Float32Array(height.length).fill(80);
  const pit = new Float32Array(height.length),
    water = new Uint8Array(height.length);
  const road = new Float32Array(height.length).fill(90),
    pipe = new Float32Array(height.length).fill(120);
  const canopy = new Float32Array(height.length),
    crossing = new Uint8Array(height.length);
  function area(x0: number, z0: number, x1: number, z1: number, fn: (u: number, v: number, j: number) => void) {
    for (let v = clamp(Math.floor(z0)); v <= clamp(Math.ceil(z1)); v++)
      for (let u = clamp(Math.floor(x0), westMargin); u <= clamp(Math.ceil(x1), westMargin); u++)
        fn(u, v, index(u, v));
  }
  function ribbon(line: UV[], w: number, fn: (d: number, j: number, u: number, v: number) => void) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i];
      area(
        Math.min(a[0], b[0]) - w,
        Math.min(a[1], b[1]) - w,
        Math.max(a[0], b[0]) + w,
        Math.max(a[1], b[1]) + w,
        (u, v, j) => {
          const d = segment(u, v, a, b);
          if (d < w * w) fn(Math.sqrt(d), j, u, v);
        },
      );
    }
  }
  for (const path of roads) ribbon(path, 16, (d, j) => (road[j] = Math.min(road[j], d)));
  ribbon(pipeline, 11, (d, j) => (pipe[j] = Math.min(pipe[j], d)));
  ribbon(haul, 19, (d, j) => (road[j] = Math.min(road[j], d * 0.49)));
  area(-westMargin, -margin, 1008, 1008, (u, v, j) => {
    // The old Gold Mine bench profile projected onto the eastern highwall in the image.
    const width = 203 + 173 * ease(310, 655, v) - 51 * ease(696, 875, v) + 12 * (noise(v / 90, 7) - 0.5);
    const D =
      Math.pow(Math.abs((u + 10) / width) ** 4.2 + Math.abs((v - 449) / 595) ** 4.2, 1 / 4.2) +
      0.013 * (noise(u / 53, v / 48) - 0.5) +
      0.022 * Math.sin(v * 0.018) +
      0.008 * Math.sin(u * 0.033 + v * 0.058);
    pit[j] = D;
    if (D < 1.025) {
      const bench = mineGround(96 * D, 0);
      const bed = bench + Math.min(1, Math.abs(bench + 15.5) * 0.34) * (0.44 * (noise(u * 0.24, v * 0.24) - 0.5));
      const cut =
        -2.4 * (1 - ease(0.49, 0.51, D)) - 2.1 * (1 - ease(0.31, 0.332, D)) - 1.3 * (1 - ease(0.78, 0.8, D));
      height[j] = bed + cut + 0.09 * (noise(u * 0.16, v * 0.16) - 0.5) * (pipe[j] > 3 ? 1 : 0);
    } else {
      const natural = Math.min(ease(2, 11, road[j]), ease(2, 9, pipe[j]), ease(1.02, 1.24, D));
      height[j] =
        natural *
        ((noise(u / 68, v / 68) - 0.39) * 3.35 +
          0.52 * noise(u * 0.16, v * 0.16) +
          0.09 * noise(u * 0.52, v * 0.52));
    }
  });
  const cells = [...ponds, sump];
  cells.forEach(({ edge, level }, i) => {
    const x = edge.map((p) => p[0]),
      z = edge.map((p) => p[1]);
    area(Math.min(...x) - 25, Math.min(...z) - 25, Math.max(...x) + 25, Math.max(...z) + 25, (u, v, j) => {
      const d =
        signedDistance(u, v, edge) +
        0.95 * (noise(u * 0.3, v * 0.3) - 0.5) +
        1.61 * (noise(u * 0.12, v * 0.12) - 0.5);
      if (d >= bank[j]) return;
      bank[j] = d;
      const rim = i === 8 ? -21.3 : level + 0.82;
      const base = i === 8 ? height[j] : Math.min(height[j], 0);
      const section = level + Math.max(-3.6, Math.min(d * 0.34, rim - level));
      height[j] = section + (base - section) * ease(3, 16, d);
      if (d <= 0) water[j] = i + 1;
    });
  });
  ribbon(river, 28, (d, j, u, v) => {
    const r = 6.5 + 3 * noise(u * 0.046, v * 0.046) + noise(u * 0.28, v * 0.28);
    const val = d - r;
    height[j] = Math.min(height[j], -4.13 + Math.max(-1.6, val * 0.44));
    bank[j] = Math.min(bank[j], val);
    if (val < 0) water[j] = 10;
  });
  links.forEach(([a, b], i) =>
    ribbon([a, b], 5.2, (d, j) => {
      height[j] = Math.min(height[j], ponds[i + 1].level - 0.67 + Math.max(0, d - 2.55) * 0.75);
      if (d < 3.2) crossing[j] = i + 1;
    }),
  );
  // Shape short approaches to the bridge decks. Local x runs across the channel.
  for (const {
    mid: [cx, cz],
    deck,
    width,
    yaw,
  } of crossings) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    area(cx - 16, cz - 16, cx + 16, cz + 16, (u, v, j) => {
      const x = Math.abs((u - cx) * c - (v - cz) * s) * 0.5,
        z = Math.abs((u - cx) * s + (v - cz) * c) * 0.5;
      if (x < 1.38) return;
      const w = (1 - ease(1.92, 6, x)) * (1 - ease(width * 0.5, width * 0.5 + 1.26, z));
      height[j] += w * (deck - 0.018 - height[j]);
      if (w > 0.14) road[j] = Math.min(road[j], z * 2);
    });
  }
  // The two legs share an open square at the turn. Work in the gate's axes.
  area(342, 108, 404, 171, (u, v, j) => {
    const [x, z] = gateXZ((u - gate[0]) * 0.5, (v - gate[1]) * 0.5);
    const d = Math.min(Math.max(Math.abs(x), -z - elbow, z - 3.5), Math.max(Math.abs(z + elbow), -x, x - 8.5));
    if (d > 5.5) return;
    if (d < 1.88) height[j] = Math.min(height[j], z > 0 ? -3.53 : -4.92);
    else if (x < 9.2 && z < 2.85) {
      const shoulder = -2.32 - 0.71 * ease(6.2, 9.2, x);
      height[j] +=
        (shoulder - height[j]) * (1 - ease(2.8, 5.4, d)) * (1 - ease(0.4, 2.8, z)) * (1 - ease(8.5, 9.2, x));
    }
    // A continuous crest separates the upper pool from the lower river level.
    if (x > 2.03 && z > -1.68 && z < 2.5) {
      const crest = -2.04 + 0.084 * Math.sin(2.6 * x);
      const w = ease(-1.68, -0.94, z) * (1 - ease(0.32, 2.5, z)) * (1 - ease(12, 16.5, x));
      height[j] = Math.max(height[j], height[j] + (crest - height[j]) * w);
    }
    if (d < 3.62) crossing[j] = 8;
  });
  // Level maintenance pads without covering the wetted edge or bypassing the gate.
  area(666, 688, 722, 742, (u, v, j) => {
    if (bank[j] >= 2.3) height[j] *= ease(18, 28, Math.hypot(u - inlet[0], v - inlet[1]));
  });
  area(-westMargin, -margin, 1008, 1008, (u, v, j) => {
    if (
      pit[j] < 1.042 ||
      water[j] ||
      crossing[j] ||
      road[j] < 4.1 ||
      pipe[j] < (v > 642 && u > 595 ? 17 : 7.8) ||
      bank[j] < 2.5
    )
      return;
    for (const [a, b] of links) if (segment(u, v, a, b) < 112) return;
    let f = noise(u * 0.032, v * 0.032) * 0.45 + noise(u * 0.009, v * 0.009) * 0.55;
    if (u < 421 && u > 212 && v < 600) f += 0.28;
    if (v < 151) f += 0.31;
    if (u > 406 && v > 147 && v < 335) f -= 0.26 * ease(406, 503, u) * ease(335, 268, v);
    if (v > 565 && u > 420 && u < 551) f -= 0.094;
    if (v > 543 && v < 823 && u > 376 && u < 662) f -= 0.14;
    if (Math.hypot(u - inlet[0], v - inlet[1]) < 25 || Math.hypot(u - gate[0], v - gate[1]) < 27) return;
    canopy[j] = f * ease(2, 9, bank[j]) * ease(3.8, 9, road[j]);
  });
  return { height, pit, water, bank, canopy, road, pipe, crossing };
}
let shared: ReturnType<typeof makeField> | undefined;
export function field() {
  return (shared ??= makeField());
}
export function ground(x: number, z: number) {
  const u = Math.min(N - margin - 0.00001, clamp(x * 2 + 425, westMargin)),
    v = Math.min(N - margin - 0.00001, clamp(z * 2 + 432)),
    a = Math.floor(u),
    b = Math.floor(v),
    j = index(a, b);
  const dx = u - a,
    dz = v - b,
    h = field().height;
  // Same diagonal as the ground mesh.
  return dx + dz < 1
    ? h[j] * (1 - dx - dz) + h[j + 1] * dx + h[j + side] * dz
    : h[j + side + 1] * (dx + dz - 1) + h[j + 1] * (1 - dz) + h[j + side] * (1 - dx);
}
export function groundUV(u: number, v: number) {
  const [x, , z] = at(u, 0, v);
  return ground(x, z);
}

function gateXZ(dx: number, dz: number): UV {
  const c = Math.cos(gateYaw),
    s = Math.sin(gateYaw);
  return [dx * c - dz * s, dx * s + dz * c];
}
export function walkGround(x: number, z: number) {
  for (const {
    mid: [cx, cz],
    deck,
    width,
    yaw,
  } of crossings) {
    const dx = x - (cx - 425) * 0.5,
      dz = z - (cz - 432) * 0.5;
    if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue;
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    if (Math.abs(dx * c - dz * s) <= 1.71 && Math.abs(dx * s + dz * c) <= width * 0.5) return deck;
  }
  const [gx, gz] = gateXZ(x - (gate[0] - 425) * 0.5, z - (gate[1] - 432) * 0.5);
  if (Math.abs(gx) < 1.8 && Math.abs(gz + 0.374) < 0.5) return ponds[7].level + 0.5185;
  return ground(x, z);
}
