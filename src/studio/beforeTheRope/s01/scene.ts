import { SceneBuilder } from '../../filmKit';
import { registerOverlay } from '../../filmOverlay';
import { ease } from '../../../sim/blackwood/props';
import { SILVER_CUT, SHOT, lines, DURATION } from './marks';
import './set';
import { dockTraffic } from './loading';
import { photograph } from './shots';

registerOverlay(SILVER_CUT, (g, w, h, t) => {
  g.save();
  const edge = g.createRadialGradient(0.5 * w, 0.47 * h, 0.12 * w, 0.5 * w, 0.46 * h, 0.59 * w);
  edge.addColorStop(0, 'rgba(39,22,12,0)');
  edge.addColorStop(1, 'rgba(18,15,14,.46)');
  g.fillStyle = edge;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#0c0c0b';
  g.globalAlpha = t >= 145 ? 1 : 1 - ease(0, 1.25, t);
  g.fillRect(0, 0, w, h);
  if (t >= 145) {
    g.globalAlpha = ease(145.4, 146.5, t) * (1 - ease(149.25, 150, t));
    g.fillStyle = '#efdfbe';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold ' + w * 0.054 + 'px Georgia,serif';
    const title = 'BEFORE THE ROPE';
    const step = w * (0.013 + 0.003 * ease(145, 150, t));
    let x = (w - g.measureText(title).width - (title.length - 1) * step) / 2;
    for (const ch of title) {
      const a = g.measureText(ch).width;
      g.fillText(ch, x + a / 2, h * 0.51);
      x += a + step;
    }
  }
  g.restore();
});

export function buildSilverCut() {
  const b = new SceneBuilder(SILVER_CUT, 'Before the Rope · 01 · Silver Cut', { lines: {} });
  b.actor('billy', 'btr_billy', 'Billy Hale', 71, -132.5, 55, 'idle', 'tense')
    .actor('cole', 'btr_cole', 'Cole Baker', 72.65, -130.31, -145, 'idle', 'serious')
    .actor('murphy', 'btr_murphy', 'Murphy', 77.8, -135.12, 42, 'idle', 'attentive', 0, 0.42)
    .actor('jack', 'btr_jack', 'Jack Morgan', 82.74, -124, 210, 'idle', 'attentive', 0, 0.42)
    .actor('thomas', 'btr_thomas', 'Thomas Miller', 85, -124.5, 30, 'idle', 'attentive')
    .actor('ellis', 'btr_ellis', 'West crew · Ellis', 81.5, -129, 0, 'idle', 'neutral', 0, 0.42)
    .actor('lee', 'btr_lee', 'West crew · Lee', 81.7, -131, 180, 'idle', 'attentive', 0, 0.42)
    .actor('don', 'btr_don', 'West crew · Don', 81.45, -122, 175, 'idle', 'neutral', 0, 0.42);
  b.horse('bay', 'Billy’s mount', 'bay', 69.1, -133.65, 91)
    .horse('paint', 'Cole’s paint', 'pintoTobiano', 70.85, -131.04, 164)
    .horse('gray', 'Spare', 'dappleGray', 68.25, -131.34, 83);
  // Only one rider, three independent reactions. Keep the north end open for Billy's return.
  b.ride('paint', SHOT + 0.18, 75.9, -123, 5.5);
  b.ride('gray', SHOT + 0.35, 63.3, -128.5, 3.9);
  b.horseDo('bay', SHOT + 0.24, 'rear');
  b.move('billy', 94, 71, -132.5, 55).move('billy', 96.6, 69.15, -132.7, -135);
  b.mount('billy', 'bay', 96.9, 'standing');
  // The low branches of the pine at (64.87, -136.09) extend 2.65 m from its trunk.
  b.ride('bay', 101.1, 62, -132.5, 3.7, false, 1.9, [
    [61, -137.2, 3.55, 3.1],
    [65, -139.72, 4.6, 4.1],
    [74, -136.4, 5, 0],
  ]);
  b.dismount('billy', 'bay', 108.6, 'front_slide', true);
  b.move('billy', 111, 74, -136.4, 90).move('billy', 114.5, 76.35, -135.8, 107);
  b.act('billy', 9, 'idle', 'attentive', 8)
    .act('billy', 13.2, 'inspect', 'reading', -5)
    .act('billy', 17, 'listen', 'serious', 14)
    .act('billy', 21.6, 'idle', 'serious', 14)
    .act('billy', 25.7, 'idle', 'tense', 2)
    .act('billy', 32.3, 'idle', 'attentive', -29)
    .act('billy', 34, 'idle', 'attentive', -24)
    .act('billy', 38.6, 'idle', 'attentive', -12)
    .act('billy', 41.7, 'idle', 'attentive', -21)
    .act('billy', 43.5, 'listen', 'serious', 22)
    .act('billy', 65, 'idle', 'tense')
    .act('billy', 79, 'listen', 'attentive', 12)
    .act('billy', 87, 'idle', 'attentive', 4)
    .act('billy', SHOT + 0.16, 'shockBack', 'shock', 15)
    .act('billy', 89.5, 'idle', 'fear', -33)
    .act('billy', 94, 'idle', 'tense')
    .act('billy', 104, 'idle', 'fear', 55)
    .act('billy', 111, 'idle', 'attentive')
    .act('billy', 116, 'idle', 'tense')
    .act('billy', 126, 'idle', 'sad')
    .act('billy', 137, 'idle', 'surprise')
    .act('billy', 140.7, 'idle', 'fear')
    .act('billy', 143, 'idle', 'shock');
  b.move('cole', 17, 72.65, -130.31, -145)
    .move('cole', 22, 76, -126, 222)
    .move('cole', 25, 76, -126, 222)
    .move('cole', 30, 78.75, -123, 223, 0.42)
    .move('cole', 50.7, 78.75, -123, 223, 0.42)
    .move('cole', 54, 78.6, -121.4, 80, 0.42)
    .move('cole', 63, 78.6, -121.4, 80, 0.42)
    .move('cole', 68, 82.9, -123.8, 90, 0.42);
  b.act('cole', 9, 'idle', 'serious', -4)
    .act('cole', 22, 'idle', 'serious')
    .act('cole', 30, 'idle', 'attentive', 3)
    .act('cole', 44, 'listen', 'attentive', -40)
    .act('cole', 54, 'idle', 'serious');
  b.act('thomas', 67, 'idle', 'attentive', 23)
    .act('thomas', 73, 'idle', 'attentive')
    .act('thomas', 76, 'idle', 'attentive', -32)
    .act('thomas', 79, 'idle', 'attentive', -55);
  b.move('jack', 129, 82.74, -124, 210, 0.42)
    .move('jack', 135, 78.55, -133.1, 210, 0.42)
    .move('jack', 137.46, 77.19, -135.28, 235, 0.42);
  b.act('jack', 69, 'idle', 'attentive', 9).act('jack', 74, 'idle', 'serious', 24);
  b.act('murphy', 85.78, 'idle', 'attentive', 0, 0, 80)
    .act('murphy', 88.18, 'idle', 'attentive')
    .act('murphy', 88.2, 'idle', 'shock', 32)
    .act('murphy', 96, 'idle', 'fear')
    .act('murphy', 124, 'idle', 'tense')
    .act('murphy', 132, 'idle', 'reading')
    .act('murphy', 138, 'doze', 'sad');
  b.move('ellis', 2, 81.5, -129, 0, 0.42)
    .move('ellis', 6.5, 78.1, -129, -90, 0.42)
    .move('ellis', 13, 72, -126, -72)
    .move('ellis', 39, 72, -126, -72)
    .path('ellis', 46.7, 79.5, -129, 121, { mode: 'maneuver', speed: 1.65, via: [[76, -128.9]] }, 0.42)
    .move('ellis', 49.6, 79.5, -129, 121, 0.42)
    .path('ellis', 57.5, 72, -126, -72, { mode: 'maneuver', speed: 1.6, via: [[76, -129]] })
    .move('ellis', 90, 72, -126, -72)
    .move('ellis', 97, 80, -128, 180, 0.42)
    .move('ellis', 130, 80, -128, 180, 0.42)
    .move('ellis', 139, 78.3, -135.55, -103, 0.42)
    .move('ellis', 144.6, 76.04, -135, 180);
  dockTraffic(b);
  b.move('lee', 94, 80.7, -138, -165, 0.42)
    .move('lee', 133, 80.7, -138, -165, 0.42)
    .move('lee', 144, 76.1, -136.95, 10);
  b.move('don', 89, 81.45, -122, 175, 0.42)
    .move('don', 94.6, 78.29, -135.2, -160, 0.42)
    .move('don', 96.7, 78.4, -138.3, -165, 0.42)
    .move('don', 102, 76, -144, -165);
  for (const [t, id, text, dur] of lines) {
    b.line(id, t, text);
    const line = b.keys[b.keys.length - 1];
    if (line.kind === 'line') line.dur = dur;
  }
  b.music(0, DURATION, '/audio/rope/silver-cut.mp3', 1, 0, 0);
  photograph(b);
  const film = b.build(DURATION, {
    aspect: '2.39:1',
    summary: 'Copper Valley • Thursday, September 15, 1887. A witness at the north end of the loading dock.',
  });
  film.previewRecordedMix = true;
  return film;
}
