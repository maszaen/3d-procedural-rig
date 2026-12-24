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
const accent = (base: keyof typeof ACCENTS): ClipField => ({ kind: 'color', id: 'warna', label: 'Aksen', base: ACCENTS[base] });
const height = (base: number) => num('y', 'Tinggi', base, 4, 96, 1, '%', '0 = atas layar, 100 = bawah');
const at = (pen: Pen, d: Record<string, string | number>) => (Number(d.y) / 100) * pen.h;
const decimals = (v: number) => (String(v).split('.')[1] ?? '').length;
const show = (v: number, digits: number) => v.toFixed(digits).replace('.', ',');
/** Isian untuk grafis yang menempel ke benda, pemeran, atau titik di dunia. Dibaca `aim`. */
const spotFields = (y = 0): ClipField[] => [
  { kind: 'spot', id: 'ke', label: 'Menunjuk', base: '', hint: 'Klik benda atau pemeran di viewport. Kosong = titik X Y Z' },
  num('x', 'X', 0, -5000, 5000, 0.05, 'm'), num('y', 'Y', y, -1000, 1000, 0.05, 'm'), num('z', 'Z', 0, -5000, 5000, 0.05, 'm'),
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
    id: 'judul', label: 'Kartu judul', about: 'Kartu kaca kecil di tengah: judul dan keterangan.', mode: 'overlay3d', sec: 3,
    fields: [text('judul', 'Judul', 'Judul adegan'), text('ket', 'Keterangan', ''), height(24), num('besar', 'Ukuran', 19, 10, 48, 1)],
    draw: ({ pen, data, t }) => pen.card(String(data.judul), String(data.ket), pen.w / 2, at(pen, data) + (1 - ease(t / 0.45)) * 10 * pen.s, Number(data.besar)),
  },
  {
    id: 'layar', label: 'Layar judul', about: 'Layar polos dengan tulisan besar, menggantikan gambar 3D.', mode: 'full2d', sec: 3,
    fields: [text('judul', 'Judul', 'Copper Valley'), text('ket', 'Keterangan', '1887'), { kind: 'color', id: 'latar', label: 'Latar', base: '#000000' }, num('besar', 'Ukuran', 40, 14, 96, 1)],
    draw({ pen, data, fade }) {
      const { g, s, w, h } = pen, size = Number(data.besar), sub = String(data.ket);
      pen.rect(0, 0, w, h, 0, String(data.latar));
      g.globalAlpha = fade;
      pen.text(String(data.judul), w / 2, h / 2 - (sub ? size * 0.42 * s : 0), { size, weight: 600, align: 'center' });
      if (sub) pen.text(sub, w / 2, h / 2 + size * 0.72 * s, { size: size * 0.42, weight: 400, color: MUTED, align: 'center' });
    },
  },
  {
    id: 'label', label: 'Kapsul teks', about: 'Satu baris pendek dalam kapsul, misalnya nama tempat.', mode: 'overlay3d', sec: 3,
    fields: [text('isi', 'Teks', 'Stasiun Copper Valley'), num('x', 'Mendatar', 50, 4, 96, 1, '%'), height(12), num('besar', 'Ukuran', 13, 8, 32, 1), { kind: 'choice', id: 'titik', label: 'Titik aksen', base: 'ya', options: [{ id: 'ya', label: 'Tampil' }, { id: 'tidak', label: 'Tidak' }] }, accent('cyan')],
    draw: ({ pen, data }) => pen.pill(String(data.isi), (Number(data.x) / 100) * pen.w, at(pen, data), { size: Number(data.besar), dot: data.titik === 'ya' ? String(data.warna) : undefined }),
  },
  {
    id: 'pin', label: 'Penunjuk 3D', about: 'Kartu kecil bergaris ke benda, pemeran, atau titik di dunia. Ikut bergerak bersamanya.', mode: 'overlay3d', sec: 4,
    fields: [
      text('judul', 'Judul', 'Gerbong emas'), text('ket', 'Keterangan', ''), ...spotFields(1.5),
      num('geserX', 'Kartu ke samping', 60, -260, 260, 2), num('geserY', 'Kartu ke atas', 60, -260, 260, 2), accent('oranye'),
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
    id: 'lokasi', label: 'Popup lokasi', about: 'Kartu berikon yang terus menunjuk satu tempat. Di luar layar ia tertahan di tepi dan garisnya menunjuk ke arahnya. Klip berurutan dengan nama sama menyambung.', mode: 'overlay3d', sec: 4, chain: 'judul',
    fields: [
      text('judul', 'Nama tempat', 'Stasiun'), text('ket', 'Keterangan', 'Kereta tiba pukul sembilan'), { kind: 'choice', id: 'ikon', label: 'Ikon', base: 'lokasi', options: ICON_CHOICES },
      ...spotFields(), num('arah', 'Letak kartu', 90, -180, 180, 1, '°', '0 kanan, 90 atas, 180 kiri, -90 bawah'), num('garis', 'Panjang garis', 64, 40, 320, 2),
      { kind: 'choice', id: 'cincin', label: 'Cincin', base: 'tanah', options: [{ id: 'tanah', label: 'Rebah di tanah' }, { id: 'hadap', label: 'Menghadap kamera' }], hint: 'Rebah untuk tempat, menghadap kamera untuk alat atau benda' }, num('besar', 'Ukuran', 21, 10, 40, 1), accent('cyan'),
    ],
    draw(env) {
      const { pen, run, step, since, left, frame, view, spot } = env, { g, s, w, h } = pen, base = g.globalAlpha;
      const legs = run.map(({ f0, data }) => {
        const size = Number(data.besar), k = (size / 17) * s, pad = 8 * k, tile = 34 * k, p = aim(data, spot), sub = String(data.ket), text = tile + pad * 2 + 4 * k;
        const name = { size, weight: 700 }, note = { size: size * 0.69, weight: 500, color: 'rgba(235,235,245,0.82)' };
        const full = text + 13 * k + Math.max(pen.width(String(data.judul), name), sub ? pen.width(sub, note) : 0);
        const leg: Leg = { f0, point: (f) => (p ? view(f)(p) : { x: w / 2, y: h / 2 }), angle: Number(data.arah), gap: Number(data.garis) * s, w: full, h: tile + pad * 2, lead: pad + tile / 2 };
        return { data, size, k, p, sub, name, note, text, leg };
      });
      const cuts = env.scene.cinematography.cuts.map((c) => c.frame), spotted = follow(legs.map((l) => l.leg), cuts, run[run.length - 1].f1, frame, w, h, s);
      const { mark: m, held, toward: d, card, arrived } = spotted, now = legs[step], was = legs[step - 1], bh = spotted.h, full = spotted.w, k = bh / 50, x = card.x - full / 2, top = card.y - bh / 2, color = String(now.data.warna);
      // Muncul sekali di awal rangkaian dan menutup di akhirnya. Di antaranya kartu, penanda, dan garis tidak pernah hilang.
      const part = (from: number, to: number) => ease((since - from) / (to - from)) * ease(left / 0.3), open = part(0.2, 0.56);

      if (held > 0) {
        // Cahaya di tepi layar, di sisi tempat titiknya berada.
        const reach = Math.min(Math.abs((d.x > 0 ? w - m.x : -m.x) / (d.x || 1e-6)), Math.abs((d.y > 0 ? h - m.y : -m.y) / (d.y || 1e-6))), gx = m.x + d.x * reach, gy = m.y + d.y * reach, glow = g.createRadialGradient(gx, gy, 0, gx, gy, 130 * k);
        glow.addColorStop(0, color);
        glow.addColorStop(1, `${color}00`);
        g.globalAlpha = base * held * 0.3 * part(0, 0.3);
        pen.rect(gx - 130 * k, gy - 130 * k, 260 * k, 260 * k, 0, glow);
        g.globalAlpha = base;
      }

      const stem = along(leader(spotted, 15 * k), part(0.04, 0.3));
      pen.line(stem, 'rgba(0,0,0,0.34)', 4.2 * k);
      pen.line(stem, '#ffffff', 2 * k);

      // Cincin di titiknya. Rebah di tanah mengikuti sudut kamera: diukur dari setengah meter ke timur dan ke selatan.
      const lie = ({ data: q, p }: (typeof legs)[number]) => {
        if (q.cincin !== 'tanah' || !p) return [1, 0, 0, 1];
        const see = view(frame), o = see(p), e = see([p[0] + 0.5, p[1], p[2]]), z = see([p[0], p[1], p[2] + 0.5]), ax = e.x - o.x, ay = e.y - o.y, bx = z.x - o.x, by = z.y - o.y;
        const wide = Math.sqrt((ax * ax + ay * ay + bx * bx + by * by + Math.hypot(ax * ax + ay * ay - bx * bx - by * by, 2 * (ax * bx + ay * by))) / 2);
        return wide > 1e-3 ? [ax / wide, ay / wide, bx / wide, by / wide] : [1, 0, 0, 1];
      };
      const here = lie(now), [ax, ay, bx, by] = was && arrived < 1 ? lie(was).map((v, i) => v + (here[i] - v) * arrived) : here;
      const ring = (r: number, width: number, stroke: string) => pen.line(Array.from({ length: 49 }, (_, i): [number, number] => {
        const turn = (i / 24) * Math.PI, c = Math.cos(turn) * r * k, e = Math.sin(turn) * r * k;
        return [m.x + ax * c + bx * e, m.y + ay * c + by * e];
      }), stroke, width);
      const beat = env.t;
      for (const lag of [0, 0.8]) {
        if (beat < lag) continue;
        const u = ((beat - lag) % 1.6) / 1.6;
        g.globalAlpha = base * (1 - u) ** 1.5 * (1 - held) * part(0, 0.1);
        ring(6 + 30 * ease(u), 2.2 * k, color);
      }
      g.globalAlpha = base * (1 - held);
      ring(10 * part(0, 0.24), 4.4 * k, 'rgba(0,0,0,0.3)');
      ring(10 * part(0, 0.24), 2.2 * k, '#ffffff');
      if (held > 0) {
        // Penanda di tepi: bulat dengan ujung runcing ke arah titiknya, maju mundur pelan.
        const r = 9.5 * k * part(0, 0.24), push = (1 + 0.12 * Math.sin(since * 5.2)) * r, turn = Math.atan2(d.y, d.x);
        g.globalAlpha = base * held;
        for (const [grow, fill] of [[1.6 * k, 'rgba(0,0,0,0.3)'], [0, '#ffffff']] as const) {
          g.fillStyle = fill;
          g.beginPath();
          g.arc(m.x, m.y, r + grow, turn + 0.86, turn - 0.86 + Math.PI * 2);
          g.lineTo(m.x + d.x * (push * 2.05 + grow * 1.6), m.y + d.y * (push * 2.05 + grow * 1.6));
          g.closePath();
          g.fill();
        }
      }
      g.globalAlpha = base;
      pen.dot(m.x, m.y, 4.6 * k * part(0, 0.2), color);
      if (!open) return;

      // Kartu membuka dari ujung garisnya ke dua arah.
      const end = leader(spotted, 15 * k).pop()!, from = Math.max(x, Math.min(x + full - bh, end.x - bh / 2)), left0 = from + (x - from) * open, bw = bh + (full - bh) * open;
      g.save();
      g.globalAlpha = base * clamp01(open * 3);
      pen.glass(left0, top, bw, bh, 15 * k, 'rgba(20,21,24,0.8)');
      g.beginPath();
      g.roundRect(left0, top, bw, bh, 15 * k);
      g.clip();
      const face = base * clamp01(open * 3), words = clamp01(open * 1.6 - 0.4);
      const paint = (l: (typeof legs)[number], alpha: number, title: boolean, sub: boolean) => {
        if (alpha <= 0) return;
        // Ukuran klip yang berganti ikut diskalakan, hurufnya tidak digambar ulang tiap frame.
        const z = k / l.k, tall = l.leg.h, name = String(l.data.judul);
        g.save();
        g.translate(x, top);
        g.scale(z, z);
        g.globalAlpha = face * alpha;
        if (title) {
          pen.still(`lokasi|${l.data.ikon}|${color}|${l.size}`, 0, 0, tall, tall, (q) => {
            q.rect(8 * l.k, 8 * l.k, 34 * l.k, 34 * l.k, 9.5 * l.k, color);
            drawIcon(q.g, String(l.data.ikon), tall / 2, tall / 2, 23 * l.k, 'rgba(12,14,18,0.92)');
          });
          g.globalAlpha = face * alpha * words;
          pen.still(`lokasi|${name}|${!!l.sub}|${l.size}`, 0, 0, l.leg.w, tall, (q) => q.text(name, l.text, tall * (l.sub ? 0.35 : 0.51), l.name));
        }
        g.globalAlpha = face * alpha * words;
        if (sub && l.sub) pen.still(`lokasi||${l.sub}|${l.size}`, 0, 0, l.leg.w, tall, (q) => q.text(l.sub, l.text, tall * 0.7, l.note));
        g.restore();
      };
      paint(now, 1, true, false);
      if (was && was.sub !== now.sub) paint(was, clamp01(1 - arrived * 2), false, true);
      paint(now, !was || was.sub === now.sub ? 1 : clamp01(arrived * 2 - 1), false, true);
      g.restore();
    },
  },
  {
    id: 'panel', label: 'Panel data', about: 'Angka besar yang naik, batas aman, status, dan baris metrik.', mode: 'overlay3d', sec: 6,
    fields: [
      text('judul', 'Judul', 'Getaran tanah'), text('tempat', 'Keterangan kanan', '185 m dari ledakan'), num('nilai', 'Nilai', 2.4, -1e6, 1e6, 0.1), text('satuan', 'Satuan', 'mm/dtk'), text('ket', 'Arti angka', 'Kecepatan getaran puncak'),
      num('batas', 'Batas', 5, 0, 1e6, 0.1, undefined, '0 = tanpa bar'), text('ketBatas', 'Nama batas', 'Batas izin'), text('status', 'Status', 'Aman', 'Muncul setelah angkanya selesai naik. Kosong = tidak ada'),
      text('metrik', 'Metrik', 'Frekuensi=18 Hz; Durasi=0,4 dtk', 'Nama=nilai, dipisah titik koma, paling banyak 3'), height(50), accent('cyan'),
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
    id: 'hitung', label: 'Hitung mundur', about: 'Angka tipis besar yang berkurang tiap detik, dengan kapsul keterangan di atasnya.', mode: 'overlay3d', sec: 5,
    fields: [num('dari', 'Mulai dari', 5, 1, 99, 1), text('ket', 'Keterangan', 'Area steril'), height(42), accent('merah')],
    draw({ pen, data, t }) {
      const left = Math.ceil(Number(data.dari) - t), y = at(pen, data), beat = 1 - (t % 1);
      if (data.ket) pen.pill(String(data.ket), pen.w / 2, y - 76 * pen.s, { size: 11, dot: String(data.warna) });
      if (left > 0) pen.text(String(left), pen.w / 2, y, { size: 96 + beat * 4, weight: 200, color: TEXT, align: 'center' });
    },
  },
  {
    id: 'caption', label: 'Caption per kata', about: 'Dialog tampil 3 sampai 5 kata, kata yang sedang diucapkan berkapsul kuning. Menggantikan subtitle biasa.', mode: 'overlay3d', sec: 10,
    fields: [height(80), text('siapa', 'Hanya dialog', '', 'Id pemeran. Kosong = semua')],
    draw({ pen, data, scene, filmSec }) {
      pen.g.globalAlpha = 1;
      const lines = scene.aiStage.keys.filter((k): k is Line => k.kind === 'line' && (!data.siapa || k.actor === data.siapa));
      drawCaption(pen, lines, filmSec, Number(data.y) / 100);
    },
  },
];
for (const spec of GRAPHICS) registerMotionScene(spec);
