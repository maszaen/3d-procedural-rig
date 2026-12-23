/** The Last Bloom · 01 · Gold Run: kamera. Kejadian dan gerak ada di marks.ts, ride.ts dan stunt.ts.
 *  Layar selalu bergerak dari kiri ke kanan: kereta dilihat dari timur, Caleb dilihat dari utara jembatan Redrock. */
import { SceneBuilder, type FilmSource, type ShotSpec, type TK } from '../../../studio/filmKit';
import { TRAIN_CH, TRAIN_ID } from '../../../studio/anim/animRig';
import type { V3 } from '../../../studio/scene';
import { END, FPS, GOLD_RUN, carS, clamp, goldCar, lerp, service } from './marks';
import rideRows from './ride.json';
import './set';

type Frame = 'dunia' | 'kuda' | 'gerbong';
/** Kunci: detik, mata, bidik. Di antaranya halus, di kerangka yang ikut bergerak. */
type Stop = [number, V3, V3];

const rows = rideRows as number[][];
function horseAt(t: number) {
  const f = clamp(t * FPS, 0, rows.length - 1), i = Math.floor(f), j = Math.min(i + 1, rows.length - 1), u = f - i;
  // Rata-rata satu derap supaya kamera tidak ikut mengangguk.
  let x = 0, z = 0, y = 0, n = 0;
  for (let k = -5; k <= 5; k++) {
    const a = rows[clamp(i + k, 0, rows.length - 1)], b = rows[clamp(j + k, 0, rows.length - 1)];
    x += lerp(a[0], b[0], u); z += lerp(a[1], b[1], u); y += lerp(a[2], b[2], u); n++;
  }
  const a = rows[i], b = rows[j];
  const from = a[3] / 1e4, turn = b[3] / 1e4 - from;
  return { x: x / n / 1e4, z: z / n / 1e4, y: y / n / 1e4, yaw: from + Math.atan2(Math.sin(turn), Math.cos(turn)) * u };
}
const engineAt = (t: number, ahead = 0): V3 => [85.2, 2.6, 28 - (carS(t) + 49.7 + ahead)];

function place(frame: Frame, t: number, p: V3): V3 {
  if (frame === 'dunia') return p;
  const o = frame === 'kuda' ? horseAt(t) : { ...goldCar(t), y: 0 };
  const c = Math.cos(o.yaw), s = Math.sin(o.yaw);
  return [o.x + p[0] * c + p[2] * s, o.y + p[1], o.z - p[0] * s + p[2] * c];
}

function path(stops: Stop[], t: number): [V3, V3] {
  let k = 0;
  while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
  const a = stops[k], b = stops[Math.min(k + 1, stops.length - 1)];
  const u = clamp((t - a[0]) / Math.max(1e-6, b[0] - a[0]));
  // Gerak pertama langsung melaju lalu melambat, sambungan berikutnya halus di kedua ujung.
  const w = k === 0 && stops.length === 2 ? 1 - (1 - u) ** 1.8 : u * u * (3 - 2 * u);
  const mix = (p: V3, q: V3): V3 => [lerp(p[0], q[0], w), lerp(p[1], q[1], w), lerp(p[2], q[2], w)];
  return [mix(a[1], b[1]), mix(a[2], b[2])];
}

export function buildGoldRun() {
  const b = new SceneBuilder(GOLD_RUN, '01 · Gold Run', { lines: {} });
  b.actor('caleb', 'tlb_caleb', 'Caleb Hale', 156, 23, -90, 'idle', 'serious', 0, 3.2);
  b.horse('ranger', 'Ranger', 'appaloosaLeopard', 156, 23, -90);

  const cuts: Array<{ from: number; frame: Frame; stops: Stop[]; spec: Omit<ShotSpec, 'keys'> }> = [];
  const shot = (from: number, label: string, focal: number, frame: Frame, stops: Stop[], extra: Partial<ShotSpec> = {}) =>
    cuts.push({ from, frame, stops, spec: { label, focal, aperture: 11, ...extra } });

  // ── Kereta dari jembatan tinggi ──
  shot(0, '01 · Jembatan tinggi', 70, 'dunia', [
    [0, [158, -11, 196], engineAt(0.2, 2)],
    [4.7, [100.5, 5.2, 116], engineAt(4.7, 1)],
  ], { focalTo: 26 });
  shot(4.7, '02 · Lokomotif', 32, 'dunia', [
    [4.7, [88.2, 0.75, 43], [85.8, 2.3, 75]],
    [8.5, [88.8, 1.0, 41], [85.4, 2.7, 54]],
  ], { shake: 0.14, shakeFreq: 9 });
  // ── Caleb di jembatan Redrock ──
  shot(8.5, '03 · Menunggu', 30, 'dunia', [
    [8.5, [161.6, 5.9, 16.2], [128, 2.8, 58]],
    [10.35, [160.2, 5.5, 17.2], [128, 3.2, 56]],
  ]);
  shot(10.35, '04 · Sekarang', 55, 'dunia', [
    [10.35, [151.6, 5.05, 20.3], [155.95, 5.1, 22.95]],
    [12.15, [152.3, 5.0, 20.8], [155.8, 5.12, 22.95]],
  ], { aperture: 4 });
  shot(12.15, '05 · Lepas', 18, 'dunia', [
    [12.15, [139.2, 3.9, 20.3], [150, 4.4, 22.9]],
    [14.5, [138.6, 3.8, 20.2], [146, 4.5, 23]],
    [15.55, [138.2, 3.8, 20.1], [131, 4.3, 23.6]],
  ], { shake: 0.1, shakeFreq: 9 });
  // ── Memotong jalur, mengejar ──
  shot(15.55, '06 · Perlintasan', 22, 'kuda', [
    [15.55, [1.1, 2.5, -4.6], [-0.2, 1.7, 6]],
    [19.4, [-0.4, 2.2, -4.9], [0.6, 1.6, 6]],
  ], { shake: 0.14, shakeFreq: 8 });
  shot(19.4, '07 · Mengejar', 26, 'kuda', [
    [19.4, [1.3, 5.4, 15], [1.2, 1.2, 0]],
    [22.9, [1.5, 1.5, 6.0], [0.7, 1.5, 0]],
  ], { shake: 0.08, shakeFreq: 7 });
  shot(22.9, '08 · Kuku kuda', 20, 'kuda', [
    [22.9, [-1.45, 0.38, 1.7], [0.1, 0.62, -0.25]],
    [24.35, [-1.5, 0.45, 0.9], [0.1, 0.72, -0.3]],
  ], { shake: 0.2, shakeFreq: 11 });
  shot(24.35, '09 · Mengukur jarak', 42, 'kuda', [
    [24.35, [-1.5, 1.95, 3.1], [0.05, 1.72, 0]],
    [27.55, [-1.9, 2.05, 2.5], [0.1, 1.78, 0]],
  ], { aperture: 5.6 });
  // ── Berdiri di punggung kuda ──
  shot(27.55, '10 · Berdiri', 30, 'gerbong', [
    [27.55, [-6.9, 2.3, 3.7], [-3.6, 1.72, 0.5]],
    [29.6, [-6.3, 2.35, 2.5], [-2.85, 1.78, 0.45]],
    [32.3, [-6.3, 2.5, -1.3], [-2.65, 1.98, 0.4]],
  ]);
  shot(32.3, '11 · Kumpul tenaga', 26, 'gerbong', [
    [32.3, [-1.0, 2.95, -1.75], [-2.78, 2.02, 0.4]],
    [33.2, [-1.12, 2.8, -1.45], [-2.72, 2.04, 0.42]],
  ]);
  shot(33.2, '12 · Loncat', 27, 'gerbong', [
    [33.2, [-2.35, 1.75, 4.5], [-2.1, 2.15, 0.4]],
    [34.45, [-2.15, 1.95, 4.0], [-1.35, 2.3, 0.5]],
  ], { shake: 0.12, shakeFreq: 9 });
  shot(34.45, '13 · Di atas gerbong', 24, 'gerbong', [
    [34.45, [0.35, 1.95, -2.5], [-0.55, 2.3, 0.5]],
    [36.5, [0.1, 2.05, -2.0], [0.05, 2.15, 0.4]],
  ]);
  // ── Emas ──
  shot(36.5, '14 · Gembok', 34, 'gerbong', [
    [36.5, [1.45, 2.75, 1.75], [0.05, 2.35, 0.42]],
    [37.45, [1.3, 2.65, 1.6], [0.08, 2.32, 0.42]],
  ]);
  shot(37.45, '15 · Tembak', 40, 'gerbong', [
    [37.45, [-0.62, 2.56, 2.0], [0.13, 2.3, 0.46]],
    [38.3, [-0.5, 2.46, 1.85], [0.2, 2.22, 0.44]],
  ], { aperture: 5.6, jolts: [[37.68, 0.5, 14]] });
  shot(38.3, '16 · Tutup dibuka', 30, 'gerbong', [
    [38.3, [0.95, 2.45, 1.95], [0.3, 2.3, 0.36]],
    [40.0, [0.7, 2.62, 1.7], [0.25, 2.34, 0.36]],
  ]);
  shot(40.0, '17 · Emas', 34, 'gerbong', [
    [40.0, [-0.3, 3.25, -0.62], [0.55, 2.0, 0.4]],
    [42.35, [-0.1, 3.1, -0.5], [0.5, 2.02, 0.4]],
  ], { aperture: 8 });
  shot(42.35, '18 · Cepat', 40, 'gerbong', [
    [42.35, [0.86, 2.24, -1.12], [-0.06, 2.42, 0.34]],
    [44.55, [0.74, 2.3, -0.98], [-0.08, 2.46, 0.34]],
  ]);
  // ── Terowongan ──
  shot(44.55, '19 · Peluit', 48, 'gerbong', [
    [44.55, [0.75, 2.6, 2.6], [-0.05, 2.66, 0.36]],
    [46.3, [0.5, 2.62, 1.9], [-0.05, 2.68, 0.36]],
  ], { aperture: 4 });
  shot(46.3, '20 · Terowongan', 20, 'dunia', [
    [46.3, [203.6, 1.1, -258.4], [196, 2.8, -264.4]],
    [47.2, [203.4, 1.2, -258.3], [207, 3.0, -264.8]],
    [48.25, [203.0, 1.3, -258.2], [212, 3.6, -264.8]],
  ], { shake: 0.2, shakeFreq: 10 });
  shot(48.25, '21 · Tidak ada waktu', 20, 'gerbong', [
    [48.25, [0.95, 3.35, -2.9], [-0.7, 2.6, 2.4]],
    [50.0, [0.75, 3.15, -3.1], [-1.1, 2.7, 2.6]],
  ], { shake: 0.1, shakeFreq: 8 });
  shot(50.0, '22 · Ranger', 32, 'gerbong', [
    [50.0, [-4.9, 2.35, 2.9], [-1.3, 2.25, 0.1]],
    [50.95, [-4.6, 2.3, 2.6], [-1.35, 2.3, 0.15]],
  ]);
  shot(50.95, '23 · Loncat balik', 22, 'gerbong', [
    [50.95, [-3.5, 2.55, -3.7], [-1.9, 2.3, 2.2]],
    [52.45, [-3.4, 2.3, -4.0], [-2.4, 2.2, 2.6]],
  ], { shake: 0.12, shakeFreq: 9 });
  shot(52.45, '24 · Rem', 19, 'dunia', [
    [52.45, [203.4, 0.75, -256.9], [204.6, 1.4, -262.4]],
    [54.4, [204.6, 0.8, -257.1], [208.0, 1.5, -262.4]],
  ], { shake: 0.14, shakeFreq: 9 });
  shot(54.4, '25 · Lolos', 27, 'dunia', [
    [54.4, [208.9, 1.62, -260.1], [208.1, 1.74, -262.35]],
    [58.0, [209.15, 1.72, -260.35], [208.12, 1.72, -262.35]],
  ], { aperture: 5.6 });
  shot(58.0, '26 · Ditelan gunung', 20, 'dunia', [
    [58.0, [199.5, 2.2, -257.6], [211, 3.6, -263.6]],
    [59.3, [195.5, 4.6, -253.5], [211, 5.0, -264]],
    [END, [176, 24, -236], [213, 14, -266]],
  ]);

  cuts.forEach(({ from, frame, stops, spec }, i) => {
    const to = cuts[i + 1]?.from ?? END;
    const keys: TK[] = [];
    for (let t = from; t < to - 1e-6; t += 0.25) {
      const [eye, target] = path(stops, t);
      keys.push({ at: t, mode: 'point', curve: 'linear', eye: place(frame, t, eye), target: place(frame, t, target) });
    }
    const [eye, target] = path(stops, to);
    keys.push({ at: to, mode: 'point', curve: 'linear', eye: place(frame, to, eye), target: place(frame, to, target) });
    b.shot(from, { ...spec, keys });
  });

  // Satu mix untuk efek, udara dan musik (sound.py), jamnya sama dengan gambar.
  b.mix(0, END, '/audio/bloom/gold-run.mp3');
  const film = b.build(END, { aspect: '2.39:1', summary: 'Copper Valley, 1887. Satu kereta emas, satu kuda, dan terowongan Redrock.' });
  // Kereta asli No. 27 melaju tetap. Kuncinya terlihat dan bisa diubah di track kereta.
  film.actorAnim = {
    tracks: {
      [TRAIN_ID]: {
        rig: 'train',
        ch: {
          [TRAIN_CH]: [
            { f: 0, v: service(0).s, i: 'linear' },
            { f: END * FPS, v: service(END).s, i: 'linear' },
          ],
        },
      },
    },
  };
  return film;
}

export default { project: 'the_last_bloom', title: 'The Last Bloom', map: 'copper_valley', look: 'wpit07', build: buildGoldRun } satisfies FilmSource;
