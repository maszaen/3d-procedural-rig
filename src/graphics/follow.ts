/**
 * Kartu yang terus mengikuti satu titik di dunia. Selama titiknya terlihat, kartunya bergaris ke sana. Begitu titiknya di
 * luar layar, kartunya saja yang menempel di tepi, di sisi letaknya. Semua dihitung dari frame: hasil scrub, putar, dan
 * render sama.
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

/** Titik yang ditunjuk kartu. Ukuran dalam piksel, `angle` letak kartu dari titiknya (0 kanan, 90 atas). */
export interface Leg {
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
  /** Titiknya di layar. Bisa di luar bingkai. */
  mark: XY;
  /** 0 = titiknya terlihat, 1 = di luar layar dan kartunya menempel di tepi. */
  away: number;
  /** Tengah kartu. */
  card: XY;
}

/** Jendela penghalus (frame): putaran kartu, dan perpindahan dari titiknya ke tepi layar. */
const SOFT = 6, REACH = 15;

/** Letak kartu pada satu frame. `from` sampai `until` = rentang klipnya, `cuts` = frame potongan kamera. */
export function follow(leg: Leg, cuts: readonly number[], from: number, until: number, frame: number, W: number, H: number, s: number): Placed {
  const margin = 16 * s, least = 40 * s, cx = W / 2, cy = H / 2, a = leg.w / 2, b = leg.h / 2;
  /** Di atas 1 = di luar kotak `ax`×`ay` dari tengah layar. Sudutnya membulat supaya kartu berbelok halus. */
  const beyond = (d: XY, ax: number, ay: number) => (Math.abs(d.x / ax) ** 8 + Math.abs(d.y / ay) ** 8) ** (1 / 8);
  const clip = (c: XY): XY => ({ x: clamp(c.x, margin + a, W - margin - a), y: clamp(c.y, margin + b, H - margin - b) });
  /** Jarak tengah kartu di arah (c, n) sampai tepinya lepas dari titiknya. */
  const edge = (c: number, n: number) => Math.min(a / Math.max(1e-6, Math.abs(c)), b / Math.max(1e-6, Math.abs(n)));
  /** Geser mendatar supaya garisnya jatuh di bawah ikon, atau di ujung lain untuk kartu di kiri. */
  const slide = (n: number, lean: number) => (a - leg.lead) * Math.abs(n) * lean;
  const leaning = (c: number) => clamp(c * 4 + 1, -1, 1);

  /** Keadaan satu frame sebelum dihaluskan. `way` = arah kartu dari titiknya, y ke atas. */
  const raw = (f: number) => {
    const o = leg.point(f), d = { x: o.x - cx, y: o.y - cy }, out = beyond(d, cx - 12 * s, cy - 12 * s), m = out > 1 ? { x: cx + d.x / out, y: cy + d.y / out } : o, n0 = Math.hypot(d.x, d.y) || 1;
    // Ruang yang tersisa ke arah rancangan. Kurang ruang = garisnya memendek dulu, lalu kartunya berputar ke dalam layar.
    const r = (leg.angle * Math.PI) / 180, c = Math.cos(r), n = Math.sin(r), shift = slide(n, leaning(c)), sideways = a * Math.abs(n) < b * Math.abs(c);
    const free = (sideways ? (c > 0 ? W - margin - a - m.x - shift : m.x + shift - margin - a) / Math.abs(c) : (n > 0 ? m.y - margin - b : H - margin - b - m.y) / Math.abs(n)) - edge(c, n);
    const w = ramp(0, 80 * s, least - free), inward = (Math.atan2(m.y - cy, cx - m.x) * 180) / Math.PI;
    let swing = ((((inward - leg.angle + 180) % 360) + 360) % 360) - 180;
    // Hampir berlawanan: berputar lewat sisi yang menghadap tengah layar.
    if (Math.abs(swing) > 120 && Math.cos(((leg.angle + swing / 2) * Math.PI) / 180) * (cx - m.x) < 0) swing -= Math.sign(swing) * 360;
    const to = ((leg.angle + swing * w) * Math.PI) / 180;
    return { mark: o, held: out > 1 ? 1 : 0, toward: { x: d.x / n0, y: d.y / n0 }, at: m, way: { x: Math.cos(to), y: Math.sin(to) }, lean: leaning(Math.cos(to)), gap: mix(Math.min(leg.gap, Math.max(least, free)), 46 * s, w) };
  };

  // Dihaluskan dari frame sekitarnya dalam shot yang sama. Titiknya sendiri selalu tepat.
  const now = raw(frame), first = Math.max(from, ...cuts.filter((c) => c <= frame + 1e-6)), last = Math.min(until, ...cuts.filter((c) => c > frame + 1e-6)) - 1;
  const way = { x: 0, y: 0 }, toward = { x: 0, y: 0 };
  let gap = 0, lean = 0, held = 0, all = 0;
  for (let j = Math.max(first, Math.ceil(frame - REACH)); j <= Math.min(last, Math.floor(frame + REACH)); j++) {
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
  const turn = Math.hypot(way.x, way.y) > 1e-6 ? way : now.way, n = Math.hypot(turn.x, turn.y), c = turn.x / n, v = turn.y / n, far = edge(c, v) + gap / all;
  const card = clip({ x: now.at.x + c * far + slide(v, lean / all), y: now.at.y - v * far });

  // Kartu yang tertahan tepi layar tidak pernah menutupi titiknya: digeser ke sisi terdekat yang masih muat.
  const keep = 22 * s, px = a + keep - Math.abs(card.x - now.at.x), py = b + keep - Math.abs(card.y - now.at.y);
  if (px > 0 && py > 0) {
    const ways = [{ x: Math.sign(card.x - now.at.x || cx - now.at.x || 1) * px, y: 0 }, { x: 0, y: Math.sign(card.y - now.at.y || cy - now.at.y || 1) * py }]
      .flatMap((k) => [k, { x: k.x && k.x - Math.sign(k.x) * 2 * (a + keep), y: k.y && k.y - Math.sign(k.y) * 2 * (b + keep) }])
      .filter((k) => card.x + k.x >= margin + a - 1 && card.x + k.x <= W - margin - a + 1 && card.y + k.y >= margin + b - 1 && card.y + k.y <= H - margin - b + 1)
      .sort((k, l) => Math.hypot(k.x, k.y) - Math.hypot(l.x, l.y));
    card.x += ways[0]?.x ?? 0;
    card.y += ways[0]?.y ?? 0;
  }

  // Di luar layar: menempel di tepi pada garis dari tengah layar ke letak titiknya.
  const away = ramp(0, 1, held / all), side = Math.hypot(toward.x, toward.y) > 1e-6 ? toward : now.toward, rim = beyond(side, cx - margin - a, cy - margin - b);
  return { mark: now.mark, away, card: away && rim ? mixXY(card, clip({ x: cx + side.x / rim, y: cy + side.y / rim }), away) : card };
}

/** Garis dari titik ke tepi kartu: tegak, mendatar, atau sekali berbelok. `r` = jari-jari sudut kartu. */
export function leader({ mark: m, card: c }: Placed, { w, h }: { w: number; h: number }, r: number): XY[] {
  const a = w / 2, b = h / 2, dx = m.x - c.x, dy = m.y - c.y, up = Math.sign(dy) || 1, over = Math.abs(dx) - (a - r);
  // Di atas atau di bawah kartu: tegak sampai menyentuh tepinya, juga di sudutnya yang membulat.
  if (over <= r) return [m, { x: m.x, y: c.y + up * (b - (over > 0 ? r - Math.sqrt(r * r - over * over) : 0)) }];
  const side = c.x + Math.sign(dx) * a, near = Math.max(0, b - r);
  if (Math.abs(dy) <= near) return [m, { x: side, y: m.y }];
  // Serong: naik lalu berbelok ke tengah sisi kartu. Yang masih mepet sudut menempel di sudutnya dulu supaya tidak melompat.
  const y = c.y + up * near * mix(1, clamp(1 - (Math.abs(dy) - near) / (2 * near || 1), 0, 1), ramp(0, r * 2, over - r));
  return [m, { x: m.x, y }, { x: side, y }];
}
