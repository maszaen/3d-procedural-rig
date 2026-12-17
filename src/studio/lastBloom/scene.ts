import { SceneBuilder } from '../filmKit';
import { registerOverlay } from '../filmOverlay';
import type { V3 } from '../scene';
import { X, Z, S, id, approach, car, bounds, names } from './marks';
import './set';
export const fonts =
  typeof document === 'undefined'
    ? Promise.resolve()
    : Promise.all(
        ['rye', 'garamond'].map(async (n) => {
          const face = new FontFace(n, 'url(/bloom/' + n + '.ttf)', {
            style: n === 'rye' ? 'normal' : 'italic',
          });
          document.fonts.add(await face.load());
        }),
      );
registerOverlay(id, (g, w, h, t) => {
  g.save();
  t -= approach / 24;
  if (t < 27) {
    const grad = g.createRadialGradient(w * 0.51, h * 0.43, w * 0.144, w * 0.5, h * 0.5, w * 0.55);
    grad.addColorStop(0, 'rgba(46,16,0,0)');
    grad.addColorStop(1, 'rgba(38,11,0,.28)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  } else {
    g.fillStyle = '#090807';
    g.fillRect(0, 0, w, h);
    g.globalAlpha = S(27.3, 28.06, t) * (1 - S(32.37, 33, t));
    g.translate(w * 0.5, h * 0.446);
    g.scale(w / 1280, w / 1280);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '90px rye,serif';
    g.letterSpacing = '3px';
    g.fillStyle = '#682814';
    g.fillText('THE LAST BLOOM', 0, 4);
    g.fillStyle = '#f5e1b9';
    g.fillText('THE LAST BLOOM', 0, 0);
    g.globalAlpha *= S(28.5, 29.2, t);
    g.font = 'italic 47px garamond,serif';
    g.letterSpacing = '1px';
    g.fillStyle = '#eab675';
    g.fillText('Ten Days Later', 0, 102);
    for (const s of [-1, 1]) {
      g.fillRect(s * 178, 98, s * 110, 1.35);
      g.save();
      g.translate(s * 168, 99);
      g.rotate(Math.PI / 4);
      g.fillRect(-3, -3, 6, 6);
      g.restore();
    }
  }
  g.restore();
});
// Stabilized westbound track, measured from the 120 Hz controller at four-frame intervals.
const track = [
  [152.764, 23.5, 3.2],
  [150.522, 23.5, 3.2],
  [148.28, 23.5, 3.2],
  [146.039, 23.5, 3.2],
  [143.797, 23.5, 3.2],
  [141.555, 23.5, 3.2],
  [139.314, 23.5, 3.2],
  [137.072, 23.5, 3.2],
  [134.83, 23.5, 3.2],
  [132.589, 23.5, 2.946],
  [130.347, 23.5, 2.359],
  [128.105, 23.5, 1.761],
  [125.864, 23.5, 1.163],
  [123.622, 23.5, 0.566],
  [121.38, 23.5, 0.044],
  [119.139, 23.5, 0.001],
  [116.897, 23.5, 0],
  [114.655, 23.5, 0],
  [112.414, 23.5, 0],
  [110.177, 23.5, 0],
  [107.982, 23.5, 0],
  [105.872, 23.5, 0],
  [103.879, 23.5, 0],
  [102.021, 23.5, 0],
  [100.294, 23.5, 0],
  [98.693, 23.5, 0],
  [97.214, 23.5, 0],
  [95.852, 23.5, 0],
  [94.601, 23.5, 0],
  [93.459, 23.482, 0],
  [92.417, 23.394, 0],
  [91.419, 23.167, 0],
  [90.486, 22.747, 0],
  [89.681, 22.118, 0],
  [89.057, 21.307, 0],
  [88.63, 20.355, 0],
  [88.345, 19.192, 0],
  [88.14, 17.785, 0],
  [87.977, 16.238, 0],
  [87.872, 14.669, 0],
  [87.816, 13.087, 0],
  [87.796, 11.498, 0],
];
function camera(i: number, f: number): [V3, V3] {
  f -= approach;
  const t = f / 24,
    z = Z(t),
    e = (a: number, b: number) => S(a, b, f);
  const a = (x: number, y: number, d: number): V3 => [X + x, y, z + d];
  if (i === 0)
    return [
      [X + 28 - 1.25 * t, 6.1, 106 - 1.25 * t],
      [X - 2 - 1.25 * t, 1, 71 - 1.25 * t],
    ];
  if (i === 1) {
    const [x, d, y] = track[Math.round((f - 10) / 4)];
    return [
      [
        x + 3.02 + 1.04 * e(55, 118),
        y + 2.04 + 1.36 * e(95, 146),
        d + 1.9 + 2.49 * e(53, 114) - 1.85 * e(128, 172),
      ],
      [x - 0.3, y + 1.48, d - 0.17],
    ];
  }
  if (i === 2)
    return [
      a(7.64 - 1.43 * e(192, 247), 2.65 + 1.68 * e(194, 253), 0.31 - 5.04 * e(182, 254)),
      a(1.99 - 0.96 * e(220, 254), 1.65 + 0.72 * e(196, 230) - 0.42 * e(235, 252), -0.08),
    ];
  if (i === 3) return [a(0.03, 4.96, 3.66 - 1.22 * e(276, 365)), a(0.98, 1.916, -0.63 - 0.56 * e(278, 365))];
  if (i === 4) return [a(-0.107, 1.826, -2.069), a(-0.365, 2.565, -1.36)];
  const at = car(t),
    r = at.yaw - Math.PI;
  return [
    [at.x - 1.14 * Math.cos(r) + 1.11 * Math.sin(r), 3.32, at.z + 1.11 * Math.cos(r) + 1.14 * Math.sin(r)],
    a(2.39, 2.31 + 0.26 * e(480, 509) - 1.19 * e(513, 535), -0.21 + 5.0 * e(532, 612) + 6.5 * e(615, 648)),
  ];
}
export function buildBloom() {
  const b = new SceneBuilder(id, 'The Last Bloom · 01 · Copper Valley', { lines: {} });
  b.actor('caleb', 'bloom_caleb', 'Caleb Hale', 198.83, 23.5, -90, 'idle', 'focus');
  b.horse('midnight', 'Midnight', 'grulla', 198.83, 23.5, -90);
  b.line('caleb', (389 + approach) / 24, 'There you are.');
  const line = b.keys.at(-1);
  if (line?.kind === 'line') line.dur = 1.124;
  b.music(0, 36, '/bloom/scene.mp3', 1, 0, 0);
  names.forEach((label, i) => {
    const keys = [];
    for (let f = bounds[i]; f < bounds[i + 1]; f += i === 0 || i === 4 || i === 6 ? 999 : 4) {
      const [eye, target] = camera(i, f);
      keys.push({ at: f / 24, eye, target, mode: 'point' as const, curve: 'linear' as const });
    }
    const end = bounds[i + 1],
      [eye, target] = camera(i, end);
    keys.push({ at: end / 24, eye, target, mode: 'point' as const, curve: 'linear' as const });
    b.shot(bounds[i] / 24, { label, focal: [32, 32, 39, 29, 20, 21, 21][i], aperture: 16, keys });
  });
  const film = b.build(36, {
    aspect: '2.39:1',
    summary: 'Copper Valley, 1890 · opening through Ten Days Later',
  });
  film.previewRecordedMix = true;
  return film;
}
