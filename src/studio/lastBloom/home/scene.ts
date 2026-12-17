import { SceneBuilder } from '../../filmKit';
import type { V3 } from '../../scene';
import { S } from '../marks';
import { street, runX, frames, gate } from './blocking';
import { homeId, pole, eye } from './set';
import lines from './lines.json';

const cues: [number, string, number][] = [
  [0, '01A   Billy', 45],
  [31, '01B   Caleb', 47],
  [77, '01C   Why?', 48],
  [98, '01D   The name', 48],
  [121, '02   One thousand dollars', 34],
  [gate, '03   Oak Avenue', 32],
  [245, '04   Through the door', 25],
  [300, '05   Supper', 41],
  [355, '06   Tremor', 45],
  [401, '07   The slip', 31],
  [431, '08   The catch', 33],
  [521, '09   Get Rose', 43],
  [567, '10   Billy', 44],
  [596, '11   Now', 44],
  [614, '12   Run', 25],
];
function camera(i: number, f: number): [V3, V3] {
  if (i < 4) {
    const b = i % 2 === 0,
      x = runX(f, b),
      z = street(b);
    return [
      [x - 2.91, 2.07, z + (b ? 1.74 : -1.74)],
      [x - 0.19, 1.901, z + (b ? 0.28 : -0.28)],
    ];
  }
  if (i === 4) {
    // One fixed head at the roadside. Stop panning, then pull focus onto the paper.
    const dx = Math.max(runX(f, false) - eye[0], -4.4);
    return [eye, [eye[0] + dx, 1.66, -41]];
  }
  if (i === 5) {
    const u = S(191, 249, f);
    return [
      [-17.27 + 1.29 * u, 4.62 - 3.05 * u, -38.64 - 6.22 * u],
      [-15, 0.87 + 0.65 * u, -46.34 - 3.64 * u],
    ];
  }
  if (i === 6)
    return [
      [-13.68, 1.73, -53.66],
      [-15, 1.65, -50.36 - S(245, 300, f) * 1.93],
    ];
  if (i === 7)
    return [
      [-16.16, 1.49, -55.38 - 0.28 * S(300, 355, f)],
      [-16.73, 1.391, -56.97],
    ];
  if (i === 8)
    return [
      [-17.22, 1.61, -55.01],
      [-16.52, 1.57, -56.92],
    ];
  if (i === 9) {
    const u = Math.min(1, Math.max(0, (f - 419) / 10.5)) ** 2;
    return [
      [-17.68, 1.37 - 0.86 * u, -56.83],
      [-17.05, 1.36 - 0.92 * u, -56.91],
    ];
  }
  if (i === 10)
    return [
      [-16.58, 1.69, -55.06 - 0.32 * S(431, 521, f)],
      [-16.48, 1.45, -57],
    ];
  if (i === 11 || i === 13)
    return [
      [-16.11, 1.65, -55.81],
      [-16.32, 1.6, -57.07],
    ];
  if (i === 12)
    return [
      [-16.15, 1.85, -55.46],
      [-15, 1.8, -53.94],
    ];
  return [
    [-13.37, 1.64, -54.08],
    [-15, 1.52, -53.32 + 3.09 * S(614, 635, f)],
  ];
}
export function buildHome() {
  const b = new SceneBuilder(homeId, 'The Last Bloom · 02 · A Thousand Dollars', { lines: {} });
  b.actor('caleb', 'bloom_caleb', 'Caleb Hale', 51, street(false), -90, 'idle', 'focus')
    .actor('billy', 'btr_billy', 'Billy Hale', 50.58, street(true), -90, 'idle', 'tense')
    .actor('ruth', 'bloom_ruth', 'Ruth Hale', -16.7, -57.05, 0, 'idle', 'sad', 0, 0.35)
    .horse('midnight', 'Midnight', 'grulla', 51, street(false), -90)
    .horse('sunny', 'Sunny', 'palomino', 50.58, street(true), -90);
  for (const cue of lines) {
    b.line(cue.name, cue.f / 24, cue.text);
    const line = b.keys.at(-1);
    if (line?.kind === 'line') line.dur = cue.dur;
  }
  b.music(0, frames / 24, '/bloom/home/scene.mp3', 1, 0, 0);
  cues.forEach(([start, label, focal], i) => {
    const end = cues[i + 1]?.[0] ?? frames,
      keys = [];
    for (let f = start; ; f = Math.min(end, f + (i === 4 || i === 9 ? 1 : 3))) {
      const [eye, target] = camera(i, f);
      keys.push({ at: f / 24, eye, target, mode: 'point' as const, curve: 'linear' as const });
      if (f === end) break;
    }
    const dist = Math.hypot(...eye.map((n, j) => n - pole[j])) - 0.17;
    b.shot(start / 24, {
      label,
      focal,
      keys,
      aperture: i === 4 ? 1.6 : 11,
      focusKeys:
        i === 4
          ? [
              [121 / 24, 9.6],
              [145 / 24, 6.7],
              [149 / 24, 6.3],
              [161 / 24, dist],
              [191 / 24, dist],
            ]
          : undefined,
    });
  });
  const project = b.build(frames / 24, {
    aspect: '2.39:1',
    summary: 'Ten days later · A bounty on Caleb, a cup on the kitchen floor.',
  });
  project.previewRecordedMix = true;
  return project;
}
