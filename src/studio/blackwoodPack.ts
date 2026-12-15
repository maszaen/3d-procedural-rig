import { registerOverlay } from './filmOverlay';
import { SceneBuilder } from './filmKit';
import type { V3 } from './scene';
import { cellPoint, OPENING } from '../sim/blackwood/marks';
import { TRACK_X } from '../sim/railway';
import { ease } from '../sim/blackwood/props';

registerOverlay(OPENING, (g, w, h, t) => {
  g.save();
  const vignette = g.createRadialGradient(w / 2, h / 2, 0.14 * h, w / 2, h / 2, 0.56 * w);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,5,.58)');
  g.fillStyle = vignette;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#020307';
  g.globalAlpha = 1 - ease(0.3, 2.2, t) + ease(9.2, 10, t);
  g.fillRect(0, 0, w, h);
  if (t > 2.1 && t < 8.7) {
    g.globalAlpha = ease(2.1, 3.2, t) - ease(7.37, 8.7, t);
    g.font = '500 ' + 0.055 * h + 'px Georgia, serif';
    g.fillStyle = '#ffeece';
    g.fillText('W I L L O W   V A L L E Y', 0.073 * w, h * 0.77);
    g.font = 0.033 * h + 'px Georgia, serif';
    g.fillStyle = '#e5bf86';
    g.fillText('1897   —   FRIDAY NIGHT', 0.074 * w, h * 0.842);
  }
  g.restore();
});

export function buildOpening() {
  const b = new SceneBuilder(OPENING, 'Dead or Alive? · 01A · Copper Valley Limited', { lines: {} });
  function shot(t: number, end: number, label: string, mm: number, eye: V3, target: V3, to: V3, aim = target) {
    const p = label.startsWith('02') ? cellPoint : (v: V3) => v;
    b.shot(t, {
      label,
      focal: mm,
      aperture: mm >= 65 ? 5.6 : 12,
      keys: [
        { at: t, mode: 'point', eye: p(eye), target: p(target), curve: 'linear' },
        { at: end, mode: 'point', eye: p(to), target: p(aim) },
      ],
    });
  }
  shot(
    0,
    10,
    '01A · Copper Valley Limited',
    39,
    [TRACK_X + 139, -16, 201],
    [TRACK_X, 4, 228],
    [TRACK_X + 102, -5, 263],
    [TRACK_X, 2, 302],
  );
  b.music(0, 10, '/audio/blackwood/opening.mp3', 1, 0, 0);
  const project = b.build(10, {
    aspect: '2.39:1',
    summary: 'Willow Valley · Copper Valley Limited. Friday night, 1897.',
  });
  project.previewRecordedMix = true;
  return project;
}
