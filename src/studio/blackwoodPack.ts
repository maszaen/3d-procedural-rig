import { registerOverlay } from './filmOverlay';
import { SceneBuilder } from './filmKit';
import type { RigmoFile } from './rigmoFormat';
import type { V3 } from './scene';
import { ease } from '../sim/blackwood/props';
import { runX } from '../sim/blackwood/cast';

const ID = 'doa_opening_01_03';
export const dialogue: [number, number, string][] = [
  [16.68, 18.49, 'Come on. Lean on me.'],
  [18.75, 23.08, "You'd have to carry me half a mile\njust to get to the water."],
  [26, 28.12, 'Take this to your father.'],
  [32.37, 34.97, 'You keep that till I get back.'],
  [35.94, 38.07, 'You always this much trouble?'],
  [38.22, 39.36, 'Ask my father.'],
  [40.46, 41.26, 'Go.'],
];

registerOverlay(ID, (g, w, h, t) => {
  g.save();
  const vignette = g.createRadialGradient(w / 2, h / 2, 0.14 * h, w / 2, h / 2, 0.56 * w);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,5,.58)');
  g.fillStyle = vignette;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#020307';
  g.globalAlpha = 1 - ease(0.3, 2.2, t) + ease(59, 60, t);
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
  const cue = dialogue.find(([a, b]) => t >= a && t < b);
  if (cue) {
    const lines = cue[2].split('\n');
    g.globalAlpha = 1;
    g.textAlign = 'center';
    g.font = '500 ' + h * 0.054 + 'px Arial, sans-serif';
    g.fillStyle = '#fff7ea';
    g.strokeStyle = 'rgba(0,0,0,.82)';
    g.lineWidth = h * 0.007;
    g.lineJoin = 'round';
    lines.forEach((s, i) => {
      const y = h * (0.91 - (lines.length - 1 - i) * 0.064);
      g.strokeText(s, w * 0.5, y);
      g.fillText(s, w * 0.5, y);
    });
  }
  g.restore();
});

export function buildBlackwoodPack(): RigmoFile {
  const b = new SceneBuilder(ID, '01–03 · The Red Ribbon', { lines: {} });
  function shot(t: number, end: number, label: string, mm: number, eye: V3, target: V3, to: V3, aim = target) {
    b.shot(t, {
      label,
      focal: mm,
      aperture: mm >= 65 ? 5.6 : 12,
      keys: [
        { at: t, mode: 'point', eye, target, curve: 'linear' },
        { at: end, mode: 'point', eye: to, target: aim },
      ],
    });
  }
  shot(0, 10, '01A · The night train', 48, [-5, 1.2, 53], [0, 5.5, 0], [2, 3.2, 46], [3, 1.6, 0]);
  shot(10, 14.5, '02A · Steady the key', 78, [0.18, 1.097, 0.77], [0, 1, 0.129], [0.07, 1.037, 0.658]);
  shot(
    14.5,
    16.67,
    '02B · His left knee',
    54,
    [0.05, 0.309, 2.18],
    [-0.21, 0.367, 0.06],
    [0.06, 0.38, 1.88],
    [-0.22, 0.412, 0.1],
  );
  shot(
    16.67,
    19,
    '02C · Lean on me',
    51,
    [0.17, 1.25, 2.17],
    [-0.19, 1.25, 0.117],
    [0.27, 1.33, 1.91],
    [-0.24, 1.35, 0.099],
  );
  shot(19, 23.33, '02D · Half a mile', 73, [0.397, 1.49, 1.41], [-0.33, 1.312, 0.018], [0.371, 1.48, 1.269]);
  shot(
    23.33,
    25.42,
    '02E · Behind the bars',
    47,
    [-1.03, 1.415, 1.45],
    [-1.25, 1.254, -0.12],
    [-0.83, 1.39, 1.21],
    [-0.973, 1.28, -0.73],
  );
  shot(
    25.42,
    29.45,
    '02F · The ledger',
    57,
    [-0.084, 1.411, 1.45],
    [-0.084, 0.976, 0.191],
    [0.078, 1.38, 1.312],
    [0.056, 1.176, 0.213],
  );
  shot(29.45, 31.75, '02G · A promise', 70, [0.868, 1.64, 1.361], [0.466, 1.52, 0.496], [0.754, 1.62, 1.301]);
  shot(31.75, 35.54, '02H · The knot', 85, [-0.207, 1.31, 1.04], [-0.106, 0.989, 0.229], [-0.137, 1.265, 0.952]);
  shot(35.54, 39.6, '02I · Trouble', 58, [0.145, 1.52, 1.59], [-0.265, 1.364, 0.035], [0.281, 1.5, 1.528]);
  shot(
    39.6,
    41.45,
    '02J · The breath cuts out',
    95,
    [0.253, 1.492, 1.003],
    [-0.335, 1.344, 0.028],
    [0.198, 1.477, 0.947],
  );
  shot(41.45, 43, '02K · Go', 46, [0.121, 1.567, 1.63], [0.08, 1.432, 0.281], [0.057, 1.475, 1.66]);
  shot(43, 47, '03A · Three ways out', 28, [-2.3, 4.7, 16.5], [0, 2.89, -2], [0.46, 3.88, 14], [0, 2.12, -2]);
  shot(
    47,
    49.84,
    '03B · Wet limestone',
    57,
    [runX(47) - 0.21, 0.134, 1.476],
    [runX(47), 0.161, -0.5],
    [runX(49.84) - 0.352, 0.163, 1.497],
    [runX(49.84), 0.177, -0.27],
  );
  shot(
    49.84,
    52.54,
    '03C · Over the edge',
    31,
    [0.412, 2.13, 1.221],
    [0.616, 0.52, 0.297],
    [0.635, 2.11, 1.22],
    [0.69, -0.118, 0.84],
  );
  shot(
    52.54,
    55,
    '03D · Find a foothold',
    39,
    [-1.57, 0.48, 2.55],
    [0.431, 0.723, -0.07],
    [-0.13, 0.771, 2.51],
    [2.34, 0.844, -0.4],
  );
  shot(
    55,
    60,
    '03E · Keep going',
    38,
    [-0.72, 2.333, 6.74],
    [3.313, 1.23, -0.41],
    [0.52, 2.142, 7.624],
    [5.67, 1.284, -0.41],
  );
  b.music(0, 60, '/audio/blackwood/opening.mp3', 1, 0, 0);
  const project = b.build(60, {
    aspect: '2.39:1',
    summary: 'Friday night, 1897. Willow Valley / Blackwood Mine / Eastern Caverns. English subtitle review cut.',
  });
  project.previewRecordedMix = true;
  return {
    format: 'rigmo-max',
    version: 2,
    savedAt: new Date().toISOString(),
    title: 'Dead or Alive? Preferably Alive.',
    map: {
      id: 'blackwood',
      name: 'Blackwood · Opening sets',
      base: 'empty',
      groundStyle: 'grass',
      theme: 'dark',
      navBounds: { x0: -20, x1: 20, z0: -20, z1: 60 },
      spawn: { x: 0, z: 3, headingDeg: 180 },
      hazards: false,
      arenaNpcs: false,
      teleports: [],
      elements: [],
    },
    projects: [project],
    activeProjectId: ID,
    customCurvePresets: [],
  };
}
