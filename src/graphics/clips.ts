/**
 * Katalog grafis film. Tiap entri bisa ditaruh di baris Grafis timeline mana pun dan diisi dari panel Grafis.
 * Butuh bentuk baru? Tambahkan di sini dengan `fields`-nya, jangan ditulis di dalam satu film.
 */
import * as THREE from 'three';
import { registerMotionScene, type ClipField, type MotionSceneEnv, type MotionSceneSpec } from '../studio/filmOverlay';
import type { Line } from '../studio/scene';
import { drawCaption } from './caption';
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
function along(points: Array<[number, number]>, u: number): Array<[number, number]> {
  const runs = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1])), out = [points[0]];
  let left = runs.reduce((a, b) => a + b, 0) * u;
  for (const [i, run] of runs.entries()) {
    const [a, b] = [points[i], points[i + 1]], f = run > left ? left / run : 1;
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    if ((left -= run) <= 0) break;
  }
  return out;
}
const aim = ({ data, spot }: MotionSceneEnv) => {
  const who = String(data.ke), p = who ? spot(who, String(data.keBagian ?? '')) : [Number(data.x), Number(data.y), Number(data.z)];
  return p && new THREE.Vector3(p[0], p[1], p[2]);
};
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
      const p = aim(env), o = p && proj(p);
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
    id: 'lokasi', label: 'Popup lokasi', about: 'Penanda di tanah dengan tiang dan kartu berikon, untuk memperkenalkan tempat dari udara maupun dekat.', mode: 'overlay3d', sec: 4,
    fields: [
      text('judul', 'Nama tempat', 'Stasiun'), text('ket', 'Keterangan', 'Kereta tiba pukul sembilan'), { kind: 'choice', id: 'ikon', label: 'Ikon', base: 'lokasi', options: ICON_CHOICES },
      ...spotFields(), num('tiang', 'Tinggi tiang', 74, 0, 320, 2), num('geserX', 'Kartu ke samping', 0, -320, 320, 2, undefined, '0 = kartu di atas titik'),
      { kind: 'choice', id: 'cincin', label: 'Cincin', base: 'tanah', options: [{ id: 'tanah', label: 'Rebah di tanah' }, { id: 'hadap', label: 'Menghadap kamera' }], hint: 'Rebah untuk tempat, menghadap kamera untuk alat atau benda' }, num('besar', 'Ukuran', 21, 10, 40, 1), accent('cyan'),
    ],
    draw(env) {
      const { pen, data, proj, t, dur } = env, { g, s, w, h } = pen, p = aim(env), o = p && proj(p);
      if (!p || !o) return;
      // Titik yang keluar layar meredup dulu, tidak hilang mendadak.
      const alpha = g.globalAlpha * clamp01(Math.min(o.x, w - o.x, o.y, h - o.y) / (26 * s) + 0.4);
      if (alpha <= 0) return;
      const size = Number(data.besar), k = (size / 17) * s, color = String(data.warna), title = String(data.judul), sub = String(data.ket);
      const part = (from: number, to: number) => ease((t - from) / (to - from)) * ease((dur - t) / 0.3);
      g.globalAlpha = alpha;

      // Cincin rebah di tanah mengikuti sudut kamera: diukur dari setengah meter ke timur dan ke selatan titiknya.
      const flat = data.cincin === 'tanah', a = flat && proj(p.clone().setX(p.x + 0.5)), b = flat && proj(p.clone().setZ(p.z + 0.5));
      const [ax, ay, bx, by] = a && b ? [a.x - o.x, a.y - o.y, b.x - o.x, b.y - o.y] : [1, 0, 0, 1];
      const wide = Math.max(1e-4, Math.sqrt((ax * ax + ay * ay + bx * bx + by * by + Math.hypot(ax * ax + ay * ay - bx * bx - by * by, 2 * (ax * bx + ay * by))) / 2));
      const ring = (r: number, width: number, stroke: string) => pen.line(Array.from({ length: 49 }, (_, i): [number, number] => {
        const turn = (i / 24) * Math.PI, c = (Math.cos(turn) * r * k) / wide, e = (Math.sin(turn) * r * k) / wide;
        return [o.x + ax * c + bx * e, o.y + ay * c + by * e];
      }), stroke, width);
      for (const lag of [0, 0.8]) {
        if (t < lag) continue;
        const u = ((t - lag) % 1.6) / 1.6;
        g.globalAlpha = alpha * (1 - u) ** 1.5;
        ring(6 + 30 * ease(u), 2.2 * k, color);
      }
      g.globalAlpha = alpha;
      ring(10 * part(0, 0.24), 4.4 * k, 'rgba(0,0,0,0.3)');
      ring(10 * part(0, 0.24), 2.2 * k, '#ffffff');
      pen.dot(o.x, o.y, 4.2 * k * part(0, 0.2), color);

      // Kartu di atas titik, atau di sampingnya bila digeser. Tetap di dalam layar walau titiknya di tepi.
      const name = { size, weight: 700 }, note = { size: size * 0.69, weight: 500, color: 'rgba(235,235,245,0.82)' };
      const pad = 8 * k, tile = 34 * k, bh = tile + pad * 2, full = tile + pad * 2 + 17 * k + Math.max(pen.width(title, name), sub ? pen.width(sub, note) : 0), edge = 16 * s;
      const side = Number(data.geserX) * s, lift = Number(data.tiang) * s, within = (v: number, max: number) => Math.max(edge, Math.min(max - edge, v));
      const x = within(side > 0 ? o.x + side : side < 0 ? o.x + side - full : o.x - tile / 2 - pad, w - full), top = within(o.y - lift - (side ? bh / 2 : bh), h - bh);
      const foot = top + bh, mid = top + bh / 2, joint = side > 0 ? Math.max(o.x, x) : side < 0 ? Math.min(o.x, x + full) : Math.max(x + 14 * k, Math.min(x + full - 14 * k, o.x));
      const open = part(0.2, 0.56), climb = side ? Math.sign(mid - o.y) * Math.min(5 * k, Math.abs(mid - o.y)) : -5 * k;
      if (side || o.y > foot) {
        // Tiang tegak ke kartu di atasnya. Untuk kartu di samping, naik lalu berbelok ke tepinya.
        const stem = along(side ? [[o.x, o.y + climb], [o.x, mid], [joint, mid]] : [[o.x, o.y + climb], [joint, foot]], part(0.04, 0.3));
        pen.line(stem, 'rgba(0,0,0,0.32)', 4 * k);
        pen.line(stem, '#ffffff', 1.9 * k);
      }
      if (!open) return;
      // Kartu membuka dari ujung garisnya ke dua arah.
      const from = Math.max(x, Math.min(x + full - bh, joint - bh / 2)), bx0 = from + (x - from) * open, bw = bh + (full - bh) * open;
      g.save();
      g.globalAlpha = alpha * clamp01(open * 3);
      pen.glass(bx0, top, bw, bh, 15 * k, 'rgba(20,21,24,0.8)');
      g.beginPath();
      g.roundRect(bx0, top, bw, bh, 15 * k);
      g.clip();
      const inside = (q: Pen, texts: boolean) => {
        const left = tile + pad * 2 + 4 * k;
        if (texts) {
          q.text(title, left, bh * (sub ? 0.35 : 0.51), name);
          if (sub) q.text(sub, left, bh * 0.7, note);
        } else {
          q.rect(pad, pad, tile, tile, 9.5 * k, color);
          drawIcon(q.g, String(data.ikon), pad + tile / 2, pad + tile / 2, 23 * k, 'rgba(12,14,18,0.92)');
        }
      };
      pen.still(`lokasi|${data.ikon}|${color}|${size}`, x, top, bh, bh, (q) => inside(q, false));
      g.globalAlpha *= clamp01(open * 1.6 - 0.4);
      pen.still(`lokasi|${title}|${sub}|${size}`, x, top, full, bh, (q) => inside(q, true));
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
