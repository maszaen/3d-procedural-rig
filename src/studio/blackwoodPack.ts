import { registerOverlay } from './filmOverlay';
import { SceneBuilder, fr } from './filmKit';
import type { Expression } from '../sim/face';
import type { Gesture } from './cast';
import type { Overrides, PoseKey } from './scene';
import { actorVisibility } from '../sim/filmAnimators';
import { cellPoint, OPENING } from '../sim/blackwood/marks';
import { caveFloor } from '../sim/karst';
import { TRACK_X } from '../sim/railway';
import type { V3 } from './scene';
import { ease } from '../sim/blackwood/props';

actorVisibility.set(OPENING, (id, t) => t >= 10 && (id !== 'samuel' || t < 43));
export const dialogue: [number, number, string][] = [
  [16.68, 18.49, 'Come on. Lean on me.'],
  [18.75, 23.08, "You'd have to carry me half a mile\njust to get to the water."],
  [26, 28.12, 'Take this to your father.'],
  [32.37, 34.97, 'You keep that till I get back.'],
  [35.94, 38.07, 'You always this much trouble?'],
  [38.22, 39.36, 'Ask my father.'],
  [40.46, 41.26, 'Go.'],
];

registerOverlay(OPENING, (g, w, h, t) => {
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

function stageOpening(b: SceneBuilder) {
  const S = 'samuel',
    L = 'lizzie';
  const [sx, sy, sz] = cellPoint([-0.41, 0, 0.43]),
    [lx, ly, lz] = cellPoint([0.405, 0, 0.51]);
  b.actor(S, 'ww_samuel', 'Samuel Vale', sx, sz, -86, 'idle', 'tense', 0, sy).actor(
    L,
    'ww_lizzie',
    'Young Woman',
    lx,
    lz,
    68,
    'idle',
    'focus',
    0,
    ly,
  );
  const speakers = [L, S, S, L, S, L, S];
  dialogue.forEach(([start, end, text], i) =>
    b.keys.push({
      kind: 'line',
      actor: speakers[i],
      id: 'doa_line_' + i,
      frame: fr(start),
      dur: end - start,
      text: text.replace('\n', ' '),
      caption: false,
    }),
  );
  // Grip targets are authored on the normal actor tracks. Rig solves both arms
  // against their real shoulders and the planted feet stay under Locomotion.
  function pose(
    who: string,
    t: number,
    gesture: Gesture,
    expression: Expression,
    pitch: number,
    yaw: number,
    hand?: V3,
    other?: V3,
  ) {
    const arm = (p: V3) => ({ target: cellPoint(p), space: 'world' as const, blendTime: 0.27 });
    const overrides: Overrides = {};
    if (hand) overrides[who === S ? 'leftArm' : 'rightArm'] = arm(hand);
    if (other) overrides[who === S ? 'rightArm' : 'leftArm'] = arm(other);
    b.keys.push({
      kind: 'pose',
      id: 'doa_' + who + fr(t),
      actor: who,
      frame: fr(t),
      pose: gesture,
      expression,
      head: yaw,
      pitch,
      left: 0,
      right: 0,
      ...(hand || other ? { overrides } : {}),
    });
  }
  const bow: V3 = [-0.029, 1.176, 0.213];
  pose(S, 0, 'inspect', 'tense', -24, 18, bow);
  pose(L, 0, 'listen', 'focus', -18, -7, [0.29, 1.16, 0.22]);
  for (let i = 0; i < 10; i++)
    pose(S, 10 + i * 0.184, 'inspect', 'tense', -24, 18, [
      -0.031 + 0.014 * Math.sin(i * 4),
      1.173 + 0.022 * Math.cos(i * 3),
      0.25,
    ]);
  pose(L, 11.78, 'hold', 'focus', -31, -8, [0.015, 1.214, 0.238]);
  pose(S, 11.96, 'inspect', 'focus', -25, 18, bow);
  pose(S, 13.26, 'inspect', 'tense', -18, 12, [-0.12, 1.115, 0.192]);
  pose(S, 14.3, 'sneak', 'tense', -26, 8, [-0.17, 1.03, 0.23]);
  pose(L, 13.31, 'listen', 'tense', -12, 0, [0.16, 1.07, 0.33]);
  pose(S, 15.05, 'idle', 'tense', -6, 0);
  pose(S, 16.04, 'squat', 'sad', -21, 0);
  pose(L, 16.16, 'sneak', 'fear', -20, 0, [-0.222, 0.794, 0.341], [-0.236, 0.823, 0.55]);
  pose(L, 17.62, 'hold', 'tense', -16, 0, [-0.24, 0.874, 0.29], [-0.237, 0.875, 0.52]);
  pose(S, 18.4, 'sneak', 'sad', 18, 0, [-0.18, 0.858, 0.28]);
  pose(S, 22.8, 'sneak', 'fear', 7, 52);
  pose(L, 22.85, 'listen', 'fear', -4, -44);
  pose(S, 24.56, 'sneak', 'serious', -12, 0, [-0.233, 0.816, 0.427], [-0.257, 0.818, 0.591]);
  pose(L, 25.1, 'hold', 'focus', -18, 0, [0.21, 0.928, 0.34], [0.19, 0.89, 0.582]);
  pose(S, 25.88, 'sneak', 'serious', 12, 0, [-0.124, 1.013, 0.426], [-0.085, 0.995, 0.576]);
  pose(L, 26.39, 'hold', 'focus', -24, 0, [0.131, 1.08, 0.426], [0.118, 1.02, 0.571]);
  pose(S, 27.85, 'sneak', 'sad', 18, 0, [-0.14, 0.883, 0.38], [-0.074, 0.984, 0.58]);
  pose(L, 28.07, 'hold', 'tense', -17, 0, [0.213, 1.043, 0.369], [0.122, 1.034, 0.474]);
  pose(L, 29.46, 'hold', 'serious', -16, 0, [0.17, 1.097, 0.335], [0.54, 1.41, 0.61]);
  pose(L, 30.75, 'hold', 'serious', -6, 0, [0.17, 1.097, 0.335], [0.42, 1.306, 0.72]);
  for (let j = 0; j < 6; j++)
    pose(
      L,
      31.48 + j * 0.41,
      'sneak',
      'focus',
      -16,
      0,
      [0.174, 0.84, 0.301],
      [-0.127, 0.964 + 0.03 * Math.sin(2 * j), 0.585 + 0.041 * Math.cos(j * 2)],
    );
  pose(L, 34.13, 'hold', 'smile', -14, 0, [0.172, 1.063, 0.326], [0.209, 1.064, 0.494]);
  pose(S, 35.43, 'sneak', 'smirk', 18, 0);
  pose(S, 39.4, 'sneak', 'fear', 12, 50);
  pose(L, 39.48, 'hold', 'fear', 4, -47, [0.172, 1.063, 0.326], [0.209, 1.064, 0.494]);
  pose(S, 40.21, 'sneak', 'tense', 17, 4);
  const carry = (t: number, g: Gesture, expression: Expression, pitch: number, yaw: number) => {
    pose(L, t, g, expression, pitch, yaw);
    const key = b.keys[b.keys.length - 1] as PoseKey;
    key.overrides = { leftArm: { target: [-0.015, 1.071, 0.2], space: 'body', blendTime: 0.33 } };
  };
  carry(40.84, 'idle', 'tense', 0, 0);
  b.move(L, 41.21, lx, lz, 68, ly).move(L, 42.96, lx - 0.51, lz - 4, 185, ly);
  function route(t: number, x: number, z: number, h: number) {
    b.move(L, t, x, z, h, caveFloor(x, z)!);
  }
  // Two ellipses at hard cuts. Each segment uses the underground nav district.
  route(43, 493, 953, -153);
  carry(43, 'lantern', 'fear', -8, 0);
  route(46.96, 486, 938, -155);
  route(47, 459, 864, -90);
  route(50.1, 449.61, 864, -90);
  pose(L, 49.29, 'sneak', 'shock', -39, 0);
  const skid = b.keys[b.keys.length - 1] as PoseKey;
  skid.overrides = {
    rightArm: { target: [-0.24, 0.931, 0.68], space: 'body', blendTime: 0.26 },
    leftArm: { target: [0.45, 0.76, -0.08], space: 'body', blendTime: 0.26 },
    rightLeg: { target: [-0.078, 0, 0.342], space: 'body', footPitch: 9, blendTime: 0.24 },
  };
  carry(51.98, 'lantern', 'tense', -23, 16);
  route(52.95, 449.61, 864, -90);
  route(55.65, 455.45, 861.15, 130);
  route(60, 465, 850, 139);
}

export function buildOpening() {
  const b = new SceneBuilder(OPENING, 'Dead or Alive? · 01–03 · The Red Ribbon', { lines: {} });
  stageOpening(b);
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
  shot(10, 14.5, '02A · Steady the key', 69, [0.15, 1.254, 0.923], [0, 1.184, 0.142], [0.049, 1.227, 0.781]);
  shot(14.5, 16.67, '02B · His left knee', 55, [-0.22, 0.267, 2.16], [-0.296, 0.473, 0.403], [-0.09, 0.39, 2.14]);
  shot(16.67, 19, '02C · Lean on me', 41, [0.92, 1.326, 2.25], [-0.162, 0.954, 0.405], [0.84, 1.28, 2.13]);
  shot(19, 23.33, '02D · Half a mile', 60, [0.534, 1.403, 1.78], [-0.302, 1.191, 0.414], [0.478, 1.318, 1.663]);
  shot(
    23.33,
    25.42,
    '02E · Behind the bars',
    41,
    [1.11, 1.51, 2.92],
    [4.68, 1.57, -1.63],
    [1.56, 1.472, 2.65],
    [4.85, 1.53, -1.96],
  );
  shot(
    25.42,
    29.45,
    '02F · The ledger',
    55,
    [-0.06, 1.253, 1.859],
    [0, 1.014, 0.491],
    [0.078, 1.29, 1.73],
    [0.083, 1.118, 0.47],
  );
  shot(29.45, 31.75, '02G · A promise', 74, [1.37, 1.687, 1.419], [0.565, 1.438, 0.57], [1.227, 1.62, 1.364]);
  shot(31.75, 35.54, '02H · The knot', 75, [-0.154, 1.272, 1.476], [-0.151, 0.969, 0.571], [-0.13, 1.191, 1.437]);
  shot(35.54, 39.6, '02I · Trouble', 52, [0.335, 1.427, 2.202], [-0.206, 1.196, 0.439], [0.428, 1.398, 2.085]);
  shot(
    39.6,
    41.45,
    '02J · The breath cuts out',
    79,
    [0.498, 1.282, 1.433],
    [-0.255, 1.18, 0.421],
    [0.409, 1.265, 1.387],
  );
  // Let the ledger pass the lens, then settle on Samuel's ribbon.
  // Keep the top of the frame below her chin throughout the turn.
  shot(41.45, 43, '02K · Go', 43, [0.296, 0.94, 2.515], [0.157, 0.79, 0.456], [0.28, 0.92, 2.52], [-0.14, 0.797, 0.547]);
  shot(43, 47, '03A · Three ways out', 26, [465, -468, 919], [469, -488, 952], [479, -481, 926], [481, -489, 942]);
  const follow = (
    start: number,
    end: number,
    label: string,
    focal: number,
    offset: V3,
    aim: V3,
    to: V3,
    bone: 'head' | 'pelvis' = 'pelvis',
  ) =>
    b.shot(start, {
      label,
      focal,
      aperture: 9,
      keys: [
        { at: start, mode: 'follow', actor: 'lizzie', offset, aim, bone, smooth: 0 },
        { at: end, mode: 'follow', actor: 'lizzie', offset: to, aim, bone, smooth: 0 },
      ],
    });
  follow(47, 49.84, '03B · Wet limestone', 49, [-0.36, 0.21, 2.056], [0, -0.665, 0], [-0.6, 0.036, 1.885]);
  shot(
    49.84,
    52.54,
    '03C · Over the edge',
    26,
    [451.34, -458.27, 863.19],
    [449.63, -461.17, 863.85],
    [450.02, -458.7, 862.93],
    [448.99, -462.36, 863.62],
  );
  follow(52.54, 55, '03D · Find a foothold', 32, [0.27, 1.1, 1.697], [0.05, -0.214, 0.04], [-0.38, 0.68, 1.84]);
  shot(55, 60, '03E · Keep going', 33, [447, -458, 866], [456, -460, 860], [450, -455, 862], [464, -456, 850]);
  b.music(0, 60, '/audio/blackwood/opening.mp3', 1, 0, 0);
  const project = b.build(60, {
    aspect: '2.39:1',
    summary: 'Willow Valley · Blackwood Mine · Eastern Caverns. Friday night, 1897.',
  });
  project.previewRecordedMix = true;
  return project;
}
