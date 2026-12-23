import * as T from 'three';
import { createWP07 } from './world';
import { pacAction } from './pacAction';
import { waterColumn } from './waterColumn';
import { filmDaylight } from './daylight';
import { motion } from '../../../mine-film/wp07/film/water.js';
import { fps, cuts as cues } from '../../../mine-film/wp07/film/time.json';

// Match the camera's slow ascent after aggregation. Integrate the speed
// ramp analytically so a scrub and a continuous play land on the same flocs.
function settlingFrame(frame: number) {
  const start = 670, slowFrames = 14, speed = 0.2, riseStart = 740, clear = 790;
  if (frame <= start) return frame;
  const end = cues[8] - 1;
  if (frame >= clear) return end;
  const elapsed = frame - start;
  const ramp = Math.min(elapsed / slowFrames, 1);
  const easeOut = slowFrames * (ramp - ramp ** 3 + 0.5 * ramp ** 4);
  const rise = Math.max(0, (frame - riseStart) / (clear - riseStart));
  const remaining = end - start - speed * (clear - start) - (1 - speed) * slowFrames / 2;
  // 20% speed through the close-up, then ease out as the lens clears the surface.
  return start + speed * elapsed + (1 - speed) * easeOut + remaining * rise ** 3;
}

// The old editorial beats are animation cues only. Visibility and lighting
// depend on the camera that is actually drawing this pass, including PiP.
export function createWP07Film(scene: T.Scene) {
  const site = createWP07(scene);
  const move = motion(site, true);
  const operator = pacAction(site.group);
  const column = waterColumn(scene, site.group);
  site.ready = column.ready;
  const releaseDaylight = filmDaylight(scene, site.sun);
  const dispose = site.dispose;
  site.dispose = (s) => {
    releaseDaylight();
    column.dispose();
    dispose(s);
  };
  site.setTheme = (s) => {
    s.background = new T.Color(0xcde2e8);
    s.fog = null;
  };
  site.updateDynamic = (time, filmTime) => {
    const n = T.MathUtils.clamp((filmTime ?? time) * fps, 0, cues[cues.length - 1] - 1);
    move(n / fps);
    operator(n);
    column.animate(n / fps, T.MathUtils.clamp((settlingFrame(n) - cues[7]) / (cues[8] - cues[7] - 1), 0, 1));
  };
  site.updateDynamic(0);
  return site;
}
