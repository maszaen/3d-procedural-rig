/**
 * Kartu yang terus mengikuti satu titik di dunia. Titik di luar layar ditahan di tepi, ke arah letaknya, seperti penanda
 * di peta game. Kartunya berputar ke sisi dalam, jadi garisnya selalu terlihat. Semua dihitung dari frame: hasil scrub,
 * putar, dan render sama.
 */
export interface XY {
  x: number;
  y: number;
}
/** Kamera film pada satu frame. */
export interface ViewPose {
  eye: readonly number[];
  target: readonly number[];
  fov: number;
  roll: number;
  projection: string;
}
export type View = (p: readonly number[]) => XY;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ramp = (a: number, b: number, v: number) => {
  const u = clamp((v - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const mixXY = (a: XY, b: XY, u: number): XY => ({ x: mix(a.x, b.x, u), y: mix(a.y, b.y, u) });
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: number[]) => a.map((v) => v / (Math.hypot(...a) || 1));

/** Titik dunia ke piksel. Yang di belakang kamera menjadi titik jauh di luar layar, di sisi letaknya. */
export function projector(c: ViewPose, w: number, h: number): View {
  const ahead = c.target.map((v, i) => v - c.eye[i]), z = unit(ahead), r = (c.roll * Math.PI) / 180, side = cross(z, [0, 1, 0]);
  const up = [0, 1, 0].map((v, i) => v * Math.cos(r) + side[i] * Math.sin(r) + z[i] * z[1] * (1 - Math.cos(r)));
  const x = unit(cross(z, up)), y = cross(x, z), half = Math.tan((c.fov * Math.PI) / 360);
  return (p) => {
    const d = p.map((v, i) => v - c.eye[i]), dx = dot(d, x), dy = dot(d, y), dz = dot(d, z);
    if (c.projection === 'orthographic') return { x: w / 2 + (dx * h) / (2 * half * Math.max(1, Math.hypot(...ahead))), y: h / 2 - (dy * h) / (2 * half * Math.max(1, Math.hypot(...ahead))) };
    if (dz > 0.05) return { x: w / 2 + (dx * h) / (2 * half * dz), y: h / 2 - (dy * h) / (2 * half * dz) };
    const n = Math.hypot(dx, dy), far = (w + h) * 8;
    return n < 1e-6 ? { x: w / 2, y: h / 2 + far } : { x: w / 2 + (dx / n) * far, y: h / 2 - (dy / n) * far };
  };
}

/** Satu titik yang ditunjuk kartu mulai frame `f0`. Ukuran dalam piksel, `angle` letak kartu dari titiknya (0 kanan, 90 atas). */
export interface Leg {
  f0: number;
  point: (frame: number) => XY;
  angle: number;
  /** Panjang garis. */
  gap: number;
  w: number;
  h: number;
  /** Jarak tepi kartu ke garisnya bila kartu di atas atau di bawah titik. */
  lead: number;
}
export interface Placed {
  /** Penanda: di titiknya, atau ditahan di tepi layar. */
  mark: XY;
  /** 0 = titiknya terlihat, 1 = ditahan di tepi. */
  held: number;
  /** Arah ke titik yang ditahan, vektor satuan. */
  toward: XY;
  /** Tengah kartu. */
  card: XY;
  w: number;
  h: number;
  /** Titik yang sedang ditunjuk dan seberapa jauh perpindahannya dari titik sebelumnya. */
  leg: number;
  arrived: number;
}
/** Keadaan satu frame sebelum dihaluskan. `way` = arah kartu dari penandanya, y ke atas. `lean` = kartu melebar ke kanan (1) atau ke kiri (-1) garisnya. */
interface Raw {
  mark: XY;
  held: number;
  toward: XY;
  way: XY;
  lean: number;
  gap: number;
  w: number;
  h: number;
  lead: number;
}

/** Lama berpindah ke titik berikutnya, dan jendela penghalus putaran kartu (frame). */
const TRAVEL = 20, SOFT = 6, REACH = 15;

export function follow(legs: Leg[], cuts: readonly number[], until: number, frame: number, W: number, H: number, s: number): Placed {
  const inset = 28 * s, margin = 16 * s, least = 40 * s, cx = W / 2, cy = H / 2, ax = cx - inset, ay = cy - inset;
  /** Di atas 1 = di luar bingkai. Sudutnya membulat supaya penanda berbelok halus. */
  const beyond = (dx: number, dy: number) => (Math.abs(dx / ax) ** 8 + Math.abs(dy / ay) ** 8) ** (1 / 8);
  /** Jarak tengah kartu di arah (c, n) sampai tepinya lepas dari penanda. */
  const edge = (c: number, n: number, k: { w: number; h: number }) => Math.min(k.w / 2 / Math.max(1e-6, Math.abs(c)), k.h / 2 / Math.max(1e-6, Math.abs(n)));
  /** Geser mendatar supaya garisnya jatuh di bawah ikon, atau di ujung lain untuk kartu di kiri. */
  const slide = (n: number, lean: number, k: { w: number; lead: number }) => (k.w / 2 - k.lead) * Math.abs(n) * lean;
  const leaning = (c: number) => clamp(c * 4 + 1, -1, 1);

  /** Arah dan panjang garis untuk penanda di `m`. Kurang ruang = garisnya memendek dulu, lalu kartunya berputar ke dalam layar. */
  const aimCard = (leg: Leg, m: XY): Pick<Raw, 'way' | 'lean' | 'gap'> => {
    const a = leg.w / 2, b = leg.h / 2, r = (leg.angle * Math.PI) / 180, c = Math.cos(r), n = Math.sin(r), shift = slide(n, leaning(c), leg);
    const sideways = a * Math.abs(n) < b * Math.abs(c);
    const free = (sideways ? (c > 0 ? W - margin - a - m.x - shift : m.x + shift - margin - a) / Math.abs(c) : (n > 0 ? m.y - margin - b : H - margin - b - m.y) / Math.abs(n)) - edge(c, n, leg);
    const w = ramp(0, 80 * s, least - free), inward = (Math.atan2(m.y - cy, cx - m.x) * 180) / Math.PI;
    let swing = ((((inward - leg.angle + 180) % 360) + 360) % 360) - 180;
    // Hampir berlawanan: berputar lewat sisi yang menghadap tengah layar.
    if (Math.abs(swing) > 120 && Math.cos(((leg.angle + swing / 2) * Math.PI) / 180) * (cx - m.x) < 0) swing -= Math.sign(swing) * 360;
    const to = ((leg.angle + swing * w) * Math.PI) / 180;
    return { way: { x: Math.cos(to), y: Math.sin(to) }, lean: leaning(Math.cos(to)), gap: mix(Math.min(leg.gap, Math.max(least, free)), 46 * s, w) };
  };

  const one = (leg: Leg, f: number): Raw => {
    const o = leg.point(f), dx = o.x - cx, dy = o.y - cy, t = beyond(dx, dy), n = Math.hypot(dx, dy) || 1, mark = t > 1 ? { x: cx + dx / t, y: cy + dy / t } : o;
    return { mark, held: t > 1 ? ramp(0, 60 * s, Math.hypot(o.x - mark.x, o.y - mark.y)) : 0, toward: { x: dx / n, y: dy / n }, ...aimCard(leg, mark), w: leg.w, h: leg.h, lead: leg.lead };
  };
  const legAt = (f: number) => {
    let i = 0;
    while (i + 1 < legs.length && legs[i + 1].f0 <= f) i++;
    return i;
  };
  /** 1 = sudah di titik ini. Pada potongan kamera, penanda langsung di tempat barunya. */
  const arrival = (i: number, f: number) => (i === 0 || cuts.some((c) => Math.abs(c - legs[i].f0) <= 1) ? 1 : ramp(0, TRAVEL, f - legs[i].f0));
  const raw = (f: number): Raw => {
    const i = legAt(f), u = arrival(i, f), b = one(legs[i], f);
    if (u >= 1) return b;
    const a = one(legs[i - 1], f);
    return { mark: mixXY(a.mark, b.mark, u), held: mix(a.held, b.held, u), toward: mixXY(a.toward, b.toward, u), way: mixXY(a.way, b.way, u), lean: mix(a.lean, b.lean, u), gap: mix(a.gap, b.gap, u), w: mix(a.w, b.w, u), h: mix(a.h, b.h, u), lead: mix(a.lead, b.lead, u) };
  };

  // Putaran kartu dan arah di tepi layar dihaluskan dari frame sekitarnya dalam shot yang sama. Penanda di titiknya selalu tepat.
  const now = raw(frame), from = Math.max(legs[0].f0, ...cuts.filter((c) => c <= frame + 1e-6)), to = Math.min(until, ...cuts.filter((c) => c > frame + 1e-6)) - 1;
  const toward = { x: 0, y: 0 }, way = { x: 0, y: 0 };
  let gap = 0, lean = 0, held = 0, all = 0;
  for (let j = Math.max(from, Math.ceil(frame - REACH)); j <= Math.min(to, Math.floor(frame + REACH)); j++) {
    const g = Math.exp(-((j - frame) ** 2) / (2 * SOFT * SOFT)), r = j === frame ? now : raw(j);
    all += g;
    gap += g * r.gap;
    lean += g * r.lean;
    held += g * r.held;
    way.x += g * r.way.x;
    way.y += g * r.way.y;
    toward.x += g * r.held * r.toward.x;
    toward.y += g * r.held * r.toward.y;
  }
  if (!all) [gap, lean, held, all] = [now.gap, now.lean, now.held, 1];
  held /= all;
  const { w, h } = now, i = legAt(frame), pull = Math.hypot(toward.x, toward.y), out = pull > 1e-6 ? { x: toward.x / pull, y: toward.y / pull } : now.toward;
  const rim = beyond(out.x, out.y), mark = held > 0 && rim > 0 ? mixXY(now.mark, { x: cx + out.x / rim, y: cy + out.y / rim }, held) : now.mark;
  const turn = Math.hypot(way.x, way.y) > 1e-6 ? way : now.way, n = Math.hypot(turn.x, turn.y), c = turn.x / n, v = turn.y / n, far = edge(c, v, now) + gap / all, a = w / 2, b = h / 2;
  const card = { x: clamp(mark.x + c * far + slide(v, lean / all, now), margin + a, W - margin - a), y: clamp(mark.y - v * far, margin + b, H - margin - b) };

  // Kartu yang tertahan tepi layar tidak pernah menutupi penandanya: digeser ke sisi terdekat yang masih muat.
  const keep = 22 * s, px = a + keep - Math.abs(card.x - mark.x), py = b + keep - Math.abs(card.y - mark.y);
  if (px > 0 && py > 0) {
    const ways = [{ x: Math.sign(card.x - mark.x || cx - mark.x || 1) * px, y: 0 }, { x: 0, y: Math.sign(card.y - mark.y || cy - mark.y || 1) * py }]
      .flatMap((k) => [k, { x: k.x && k.x - Math.sign(k.x) * 2 * (a + keep), y: k.y && k.y - Math.sign(k.y) * 2 * (b + keep) }])
      .filter((k) => card.x + k.x >= margin + a - 1 && card.x + k.x <= W - margin - a + 1 && card.y + k.y >= margin + b - 1 && card.y + k.y <= H - margin - b + 1)
      .sort((k, l) => Math.hypot(k.x, k.y) - Math.hypot(l.x, l.y));
    card.x += ways[0]?.x ?? 0;
    card.y += ways[0]?.y ?? 0;
  }
  return { mark, held, toward: out, card, w, h, leg: i, arrived: arrival(i, frame) };
}

/** Garis dari penanda ke tepi kartu: tegak, mendatar, atau sekali berbelok. `r` = jari-jari sudut kartu. */
export function leader({ mark: m, card: c, w, h }: Placed, r: number): XY[] {
  const a = w / 2, b = h / 2, dx = m.x - c.x, dy = m.y - c.y, up = Math.sign(dy) || 1, over = Math.abs(dx) - (a - r);
  // Di atas atau di bawah kartu: tegak sampai menyentuh tepinya, juga di sudutnya yang membulat.
  if (over <= r) return [m, { x: m.x, y: c.y + up * (b - (over > 0 ? r - Math.sqrt(r * r - over * over) : 0)) }];
  const side = c.x + Math.sign(dx) * a, near = Math.max(0, b - r);
  if (Math.abs(dy) <= near) return [m, { x: side, y: m.y }];
  // Serong: naik lalu berbelok ke tengah sisi kartu. Yang masih mepet sudut menempel di sudutnya dulu supaya tidak melompat.
  const y = c.y + up * near * mix(1, clamp(1 - (Math.abs(dy) - near) / (2 * near || 1), 0, 1), ramp(0, r * 2, over - r));
  return [m, { x: m.x, y }, { x: side, y }];
}
