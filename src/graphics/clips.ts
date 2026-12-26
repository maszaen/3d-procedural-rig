/**
 * Katalog grafis film. Tiap entri bisa ditaruh di baris Grafis timeline mana pun dan diisi dari panel Grafis.
 * Butuh bentuk baru? Tambahkan di sini dengan `fields`-nya, jangan ditulis di dalam satu film.
 */
import * as THREE from 'three';
import { registerMotionScene, type ClipField, type MotionSceneEnv, type MotionSceneSpec } from '../studio/filmOverlay';
import type { Line } from '../studio/scene';
import { drawCaption } from './caption';
import { follow, leader, type Leg, type XY } from './follow';
import { drawIcon, ICON_CHOICES } from './icons';
import { ACCENTS, clamp01, ease, MUTED, TEXT, type Pen } from './pen';

const text = (id: string, label: string, base: string, hint?: string): ClipField => ({ kind: 'text', id, label, base, hint });
const num = (id: string, label: string, base: number, min: number, max: number, step: number, unit?: string, hint?: string): ClipField => ({ kind: 'number', id, label, base, min, max, step, unit, hint });
const accent = (base: keyof typeof ACCENTS): ClipField => ({ kind: 'color', id: 'warna', label: 'Accent', base: ACCENTS[base] });
const height = (base: number) => num('y', 'Height', base, 4, 96, 0.1, '%', '0 = top of the screen, 100 = bottom');
const at = (pen: Pen, d: Record<string, string | number>) => (Number(d.y) / 100) * pen.h;
const decimals = (v: number) => (String(v).split('.')[1] ?? '').length;
const show = (v: number, digits: number) => v.toFixed(digits).replace('.', ',');
/** Isian untuk grafis yang menempel ke benda, pemeran, atau titik di dunia. Dibaca `aim`. */
const spotFields = (y = 0): ClipField[] => [
  { kind: 'spot', id: 'ke', label: 'Points At', base: '', hint: 'Click an object or a cast member in the viewport. Empty = the point X Y Z' },
  num('x', 'X', 0, -5000, 5000, 0.01, 'm'), num('y', 'Y', y, -1000, 1000, 0.01, 'm'), num('z', 'Z', 0, -5000, 5000, 0.01, 'm'),
];
/** Potongan awal garis sepanjang `u` (0 sampai 1). */
function along(points: XY[], u: number): Array<[number, number]> {
  const runs = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y)), out: Array<[number, number]> = [[points[0].x, points[0].y]];
  let left = runs.reduce((a, b) => a + b, 0) * u;
  for (const [i, run] of runs.entries()) {
    const a = points[i], b = points[i + 1], f = run > left ? left / run : 1;
    out.push([a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f]);
    if ((left -= run) <= 0) break;
  }
  return out;
}
const aim = (data: MotionSceneEnv['data'], spot: MotionSceneEnv['spot']) =>
  String(data.ke) ? spot(String(data.ke), String(data.keBagian ?? '')) : [Number(data.x), Number(data.y), Number(data.z)] as [number, number, number];
/** "Frekuensi=18 Hz; Durasi=0,4 dtk" */
const pairs = (s: string | number) => String(s).split(';').map((p) => p.split('=').map((x) => x.trim())).filter((p) => p[0] && p[1]);

export const GRAPHICS: MotionSceneSpec[] = [
  {
    id: 'judul', label: 'Title Card', about: 'A small glass card in the center: title and subtitle.', mode: 'overlay3d', sec: 3,
    fields: [text('judul', 'Title', 'Scene title'), text('ket', 'Subtitle', ''), height(24), num('besar', 'Size', 19, 10, 48, 0.1)],
    draw: ({ pen, data, t }) => pen.card(String(data.judul), String(data.ket), pen.w / 2, at(pen, data) + (1 - ease(t / 0.45)) * 10 * pen.s, Number(data.besar)),
  },
  {
    id: 'layar', label: 'Title Screen', about: 'A plain screen with large text that replaces the 3D picture.', mode: 'full2d', sec: 3,
    fields: [text('judul', 'Title', 'Copper Valley'), text('ket', 'Subtitle', '1887'), { kind: 'color', id: 'latar', label: 'Background', base: '#000000' }, num('besar', 'Size', 40, 14, 96, 0.1)],
    draw({ pen, data, fade }) {
      const { g, s, w, h } = pen, size = Number(data.besar), sub = String(data.ket);
      pen.rect(0, 0, w, h, 0, String(data.latar));
      g.globalAlpha = fade;
      pen.text(String(data.judul), w / 2, h / 2 - (sub ? size * 0.42 * s : 0), { size, weight: 600, align: 'center' });
      if (sub) pen.text(sub, w / 2, h / 2 + size * 0.72 * s, { size: size * 0.42, weight: 400, color: MUTED, align: 'center' });
    },
  },
  {
    id: 'label', label: 'Text Capsule', about: 'One short line in a capsule, such as a place name.', mode: 'overlay3d', sec: 3,
    fields: [text('isi', 'Text', 'Copper Valley Station'), num('x', 'Horizontal', 50, 4, 96, 0.1, '%'), height(12), num('besar', 'Size', 13, 8, 32, 0.1), { kind: 'choice', id: 'titik', label: 'Accent Dot', base: 'ya', options: [{ id: 'ya', label: 'Show' }, { id: 'tidak', label: 'Hide' }] }, accent('cyan')],
    draw: ({ pen, data }) => pen.pill(String(data.isi), (Number(data.x) / 100) * pen.w, at(pen, data), { size: Number(data.besar), dot: data.titik === 'ya' ? String(data.warna) : undefined }),
  },
  {
    id: 'waktu', label: 'Time Caption', about: 'Plain words without a box, such as the time of the scene. Fades in and out softly.', mode: 'overlay3d', sec: 3,
    fields: [text('isi', 'Text', 'The night before'), num('x', 'Horizontal', 6, 2, 96, 0.1, '%'), height(88), num('besar', 'Size', 26, 10, 64, 0.1)],
    draw({ pen, data, t, dur }) {
      const { g } = pen, base = g.globalAlpha, x = (Number(data.x) / 100) * pen.w, y = at(pen, data), o = { size: Number(data.besar), weight: 600 }, words = String(data.isi);
      g.globalAlpha = base * ease(t / 0.7) * ease((dur - t) / 0.6);
      // Bayangan lembut di belakang hurufnya, supaya terbaca di gambar terang maupun gelap.
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.65)'; g.shadowBlur = 9 * pen.s; g.shadowOffsetY = 1.2 * pen.s;
      pen.text(words, x, y, o);
      g.restore();
      g.globalAlpha = base;
    },
  },
  {
    id: 'pin', label: '3D Callout', about: 'A small card with a line to an object, a cast member or a point in the world. It moves along with it.', mode: 'overlay3d', sec: 4,
    fields: [
      text('judul', 'Title', 'Gold car'), text('ket', 'Subtitle', ''), ...spotFields(1.5),
      num('geserX', 'Card to the Side', 60, -260, 260, 0.5), num('geserY', 'Card Above', 60, -260, 260, 0.5), accent('oranye'),
    ],
    draw(env) {
      const { pen, data, proj, t } = env, { s, w, h } = pen, d = (k: string) => Number(data[k]);
      const p = aim(data, env.spot), o = p && proj(new THREE.Vector3(...p));
      if (!o || o.x < 0 || o.x > w || o.y < 0 || o.y > h) return;
      const title = String(data.judul), sub = String(data.ket), lead = 20 * s;
      const bw = Math.max(pen.width(title, { size: 11, weight: 600 }), sub ? pen.width(sub, { size: 9.5, weight: 400 }) : 0) + lead + 11 * s, bh = (sub ? 36 : 24) * s;
      const grow = ease(t / 0.4), dx = d('geserX') * s * grow, dy = -d('geserY') * s * grow;
      const x = Math.max(14 * s, Math.min(w - bw - 14 * s, dx >= 0 ? o.x + dx : o.x + dx - bw)), y = Math.max(14 * s, Math.min(h - bh - 14 * s, o.y + dy - bh / 2));
      pen.dot(o.x, o.y, 7 * s, 'rgba(255,255,255,0.22)');
      pen.dot(o.x, o.y, 3 * s, '#ffffff');
      pen.line([[o.x, o.y], [o.x < x ? x : o.x > x + bw ? x + bw : x + bw / 2, o.x < x || o.x > x + bw ? y + bh / 2 : o.y < y ? y : y + bh]], 'rgba(255,255,255,0.7)', Math.max(0.8, s));
      pen.glass(x, y, bw, bh, 10 * s);
      const row = sub ? 12 * s : bh / 2;
      pen.still(`pin|${title}|${sub}|${data.warna}`, x, y, bw, bh, (q) => {
        q.dot(11 * s, row, 3 * s, String(data.warna));
        q.text(title, lead, row + 0.5, { size: 11, weight: 600 });
        if (sub) q.text(sub, lead, 25 * s, { size: 9.5, weight: 400, color: MUTED });
      });
    },
  },
  {
    id: 'lokasi', label: 'Location Popup', about: 'A place name with an icon and a line to one point. While the point is off screen, only the card stays at the edge, on the side where the point is.', mode: 'overlay3d', sec: 4,
    fields: [
      text('judul', 'Place Name', 'Station'), { kind: 'choice', id: 'ikon', label: 'Ikon', base: 'lokasi', options: ICON_CHOICES },
      ...spotFields(), num('arah', 'Card Direction', 90, -180, 180, 0.5, '°', '0 right, 90 up, 180 left, -90 down'), num('garis', 'Line Length', 64, 40, 320, 0.5),
      { kind: 'choice', id: 'cincin', label: 'Ring', base: 'tanah', options: [{ id: 'tanah', label: 'Flat on the Ground' }, { id: 'hadap', label: 'Facing the Camera' }], hint: 'Flat for places, facing the camera for tools or objects' }, num('besar', 'Size', 26, 10, 48, 0.1), accent('cyan'),
    ],
    draw(env) {
      const { pen, data, t, dur, clip, frame, view } = env, { g, s, w, h } = pen, base = g.globalAlpha, p = aim(data, env.spot);
      if (!p) return;
      const size = Number(data.besar), u = size * s, title = String(data.judul), color = String(data.warna), name = { size, weight: 700 };
      const pad = 0.36 * u, tile = 1.56 * u, tall = tile + pad * 2, text = pad + tile + 0.5 * u, wide = text + pen.width(title, name) + 0.86 * u, round = 0.72 * u;
      const cuts = env.scene.cinematography.cuts.map((c) => c.frame), leg: Leg = { point: (f) => view(f)(p), angle: Number(data.arah), gap: Number(data.garis) * s, w: wide, h: tall, lead: pad + tile / 2 };
      const spotted = follow(leg, cuts, clip.f0, clip.f1, frame, w, h, s), { mark: m, away, card } = spotted, x = card.x - wide / 2, top = card.y - tall / 2;
      const part = (from: number, to: number) => ease((t - from) / (to - from)) * ease((dur - t) / 0.3), open = part(0.2, 0.56), seen = clamp01(1 - away * 2.4);

      if (seen > 0) {
        // Garis dan cincin hanya selama titiknya terlihat.
        g.globalAlpha = base * seen;
        const stem = along(leader(spotted, leg, round), part(0.04, 0.3));
        pen.line(stem, 'rgba(0,0,0,0.34)', 0.21 * u);
        pen.line(stem, '#ffffff', 0.1 * u);
        // Rebah di tanah mengikuti sudut kamera: diukur dari setengah meter ke timur dan ke selatan.
        const see = view(frame), e = see([p[0] + 0.5, p[1], p[2]]), z = see([p[0], p[1], p[2] + 0.5]), ax = e.x - m.x, ay = e.y - m.y, bx = z.x - m.x, by = z.y - m.y;
        const reach = Math.sqrt((ax * ax + ay * ay + bx * bx + by * by + Math.hypot(ax * ax + ay * ay - bx * bx - by * by, 2 * (ax * bx + ay * by))) / 2);
        const [ex, ey, sx, sy] = data.cincin === 'tanah' && reach > 1e-3 ? [ax / reach, ay / reach, bx / reach, by / reach] : [1, 0, 0, 1];
        const ring = (r: number, width: number, stroke: string) => pen.line(Array.from({ length: 49 }, (_, i): [number, number] => {
          const turn = (i / 24) * Math.PI, c = Math.cos(turn) * r * u, n = Math.sin(turn) * r * u;
          return [m.x + ex * c + sx * n, m.y + ey * c + sy * n];
        }), stroke, width);
        // Dua denyut saat baru muncul, lalu tenang.
        for (const lag of [0, 0.7]) {
          const beat = (t - lag) / 1.4;
          if (beat <= 0 || beat >= 1) continue;
          g.globalAlpha = base * seen * (1 - beat) ** 1.5;
          ring(0.35 + 1.6 * ease(beat), 0.12 * u, color);
        }
        g.globalAlpha = base * seen;
        ring(0.52 * part(0, 0.24), 0.23 * u, 'rgba(0,0,0,0.3)');
        ring(0.52 * part(0, 0.24), 0.115 * u, '#ffffff');
        pen.dot(m.x, m.y, 0.235 * u * part(0, 0.2), color);
        g.globalAlpha = base;
      }
      if (!open) return;

      // Kartu membuka mulai dari ikonnya, dari sisi yang menempel ke garis.
      const across = tall + (wide - tall) * open, left = away < 0.5 && leader(spotted, leg, round).pop()!.x > card.x ? x + wide - across : x;
      g.save();
      g.globalAlpha = base * clamp01(open * 3);
      pen.glass(left, top, across, tall, round, 'rgba(20,21,24,0.8)');
      g.beginPath();
      g.roundRect(left, top, across, tall, round);
      g.clip();
      pen.still(`lokasi|${data.ikon}|${color}|${size}`, left, top, tall, tall, (q) => {
        q.rect(pad, pad, tile, tile, 0.44 * u, color);
        drawIcon(q.g, String(data.ikon), tall / 2, tall / 2, 1.06 * u, 'rgba(12,14,18,0.92)');
      });
      g.globalAlpha *= clamp01(open * 1.6 - 0.4);
      pen.still(`lokasi|${title}|${size}`, left, top, wide, tall, (q) => q.text(title, text, tall * 0.515, name));
      g.restore();
    },
  },
  {
    id: 'panel', label: 'Panel data', about: 'A large number that counts up, a safe limit, a status and a row of metrics.', mode: 'overlay3d', sec: 6,
    fields: [
      text('judul', 'Title', 'Ground vibration'), text('tempat', 'Right Caption', '185 m from the blast'), num('nilai', 'Value', 2.4, -1e6, 1e6, 0.1), text('satuan', 'Unit', 'mm/dtk'), text('ket', 'Number Meaning', 'Peak particle velocity'),
      num('batas', 'Limit', 5, 0, 1e6, 0.1, undefined, '0 = no bar'), text('ketBatas', 'Limit Name', 'Permit limit'), text('status', 'Status', 'Safe', 'Appears once the number has finished counting. Empty = none'),
      text('metrik', 'Metrics', 'Frequency=18 Hz; Duration=0.4 s', 'Name=value, separated by semicolons, 3 at most'), height(50), accent('cyan'),
    ],
    draw({ pen, data, t }) {
      const { g, s, w } = pen, d = (k: string) => String(data[k]), value = Number(data.nilai), limit = Number(data.batas), metrics = pairs(data.metrik).slice(0, 3);
      const pw = Math.min(w - 32 * s, 508 * s), pad = 18 * s, ph = (116 + (limit > 0 ? 34 : 0) + (metrics.length ? 46 : 0)) * s;
      const x = (w - pw) / 2, left = x + pad, right = x + pw - pad, count = ease((t - 0.35) / 2), alpha = g.globalAlpha;
      let y = at(pen, data) - ph / 2 + (1 - ease(t / 0.45)) * 10 * s;
      pen.glass(x, y, pw, ph, 24 * s, 'rgba(28,28,30,0.74)');
      y += pad;
      [0.35, 0.8, 0.5, 1, 0.45].forEach((v, i) => pen.line([[left + (i * 3.6 + 1) * s, y + (7 - v * 5.5) * s], [left + (i * 3.6 + 1) * s, y + (7 + v * 5.5) * s]], d('warna'), 2 * s));
      pen.text(d('judul'), left + 22 * s, y + 7 * s, { size: 12.5, weight: 600, color: d('warna') });
      pen.text(d('tempat'), right, y + 7 * s, { size: 11, color: MUTED, align: 'right' });
      y += 26 * s;
      const n = show(value * count, decimals(value)), big = { size: 40, weight: 600, base: 'alphabetic' as const };
      pen.text(n, left, y + 36 * s, big);
      pen.text(d('satuan'), left + pen.width(n, big) + 6 * s, y + 36 * s, { size: 16, color: MUTED, base: 'alphabetic' });
      pen.text(d('ket'), left, y + 54 * s, { size: 11.5, color: MUTED, base: 'alphabetic' });
      const done = clamp01((t - 2.4) / 0.35);
      if (d('status') && done) {
        const safe = limit <= 0 || Math.abs(value) <= limit, tone = safe ? ACCENTS.hijau : ACCENTS.merah, cw = pen.width(d('status'), { size: 12, weight: 600 }) + 34 * s, ch = 26 * s, cx = right - cw, cy = y + 14 * s + ch / 2;
        g.globalAlpha = alpha * done;
        pen.rect(cx, cy - ch / 2, cw, ch, ch / 2, safe ? 'rgba(48,209,88,0.18)' : 'rgba(255,69,58,0.2)');
        pen.line(safe ? [[cx + 11 * s, cy], [cx + 14.5 * s, cy + 3.5 * s], [cx + 20.5 * s, cy - 4 * s]] : [[cx + 15 * s, cy - 5 * s], [cx + 15 * s, cy + 1 * s]], tone, 1.8 * s);
        if (!safe) pen.dot(cx + 15 * s, cy + 5 * s, 1.1 * s, tone);
        pen.text(d('status'), cx + 25 * s, cy + 0.5, { size: 12, weight: 600, color: tone });
        g.globalAlpha = alpha;
      }
      y += 68 * s;
      if (limit > 0) {
        const bw = right - left, bh = 6 * s, tint = g.createLinearGradient(left, 0, right, 0);
        tint.addColorStop(0, ACCENTS.hijau);
        tint.addColorStop(0.75, ACCENTS.kuning);
        tint.addColorStop(1, ACCENTS.merah);
        pen.rect(left, y, bw, bh, bh / 2, 'rgba(255,255,255,0.12)');
        pen.rect(left, y, Math.max(bh, bw * clamp01((Math.abs(value) * count) / limit)), bh, bh / 2, tint);
        pen.text('0', left, y + bh + 11 * s, { size: 10, color: MUTED });
        pen.text(`${d('ketBatas')} ${show(limit, decimals(limit))} ${d('satuan')}`.trim(), right, y + bh + 11 * s, { size: 10, color: MUTED, align: 'right' });
        y += 34 * s;
      }
      if (!metrics.length) return;
      pen.line([[left, y], [right, y]], 'rgba(255,255,255,0.1)', 1);
      metrics.forEach(([name, v], i) => {
        const mx = left + (i * (right - left)) / metrics.length;
        if (i) pen.line([[mx - 8 * s, y + 7 * s], [mx - 8 * s, y + 41 * s]], 'rgba(255,255,255,0.1)', 1);
        pen.text(name, mx, y + 14 * s, { size: 10, color: MUTED });
        pen.text(v, mx, y + 32 * s, { size: 15, weight: 600 });
      });
    },
  },
  {
    id: 'hitung', label: 'Countdown', about: 'A large thin number that drops every second, with a caption capsule above it.', mode: 'overlay3d', sec: 5,
    fields: [num('dari', 'Start From', 5, 1, 99, 1), text('ket', 'Subtitle', 'Restricted area'), height(42), accent('merah')],
    draw({ pen, data, t }) {
      const left = Math.ceil(Number(data.dari) - t), y = at(pen, data), beat = 1 - (t % 1);
      if (data.ket) pen.pill(String(data.ket), pen.w / 2, y - 76 * pen.s, { size: 11, dot: String(data.warna) });
      if (left > 0) pen.text(String(left), pen.w / 2, y, { size: 96 + beat * 4, weight: 200, color: TEXT, align: 'center' });
    },
  },
  {
    id: 'caption', label: 'Caption per kata', about: 'Dialogue in groups of 3 to 5 words, with a yellow capsule on the word being spoken. Replaces plain subtitles.', mode: 'overlay3d', sec: 10,
    fields: [height(80), text('siapa', 'Dialogue Only', '', 'Cast ids. Empty = everyone')],
    draw({ pen, data, scene, filmSec }) {
      pen.g.globalAlpha = 1;
      const lines = scene.aiStage.keys.filter((k): k is Line => k.kind === 'line' && (!data.siapa || k.actor === data.siapa));
      drawCaption(pen, lines, filmSec, Number(data.y) / 100);
    },
  },
];
for (const spec of GRAPHICS) registerMotionScene(spec);
