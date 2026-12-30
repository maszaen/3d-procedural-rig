import { Stage } from 'rigmo/studio/acting/stage';
import { Pendant, WristBonds } from 'rigmo/studio/acting/ropes';
import { medicineBottle } from 'rigmo/assets/fieldProps';
import track from './terjun.json';
export { track };
import { bridgeLever, bridgeOrigin, PLANK, JACK_Z, SERGEANT_Z } from '../jembatan/redrock';
import lines from './ucapan.json';

export const FLICK = 301,
  FREE = FLICK + 5,
  LIFT = FREE + 15,
  CLEAR = LIFT + 17,
  IMPACT = track.impact,
  OFF = IMPACT - (track.meta.tWater - track.meta.tOff) * track.fps;
// Tinggi dari papan yang melendut sampai titik masuk di alur Redrock.
const sag = 0.022 * ((JACK_Z - PLANK.pivot) / (PLANK.outer - PLANK.pivot)) ** 2;
export const WATER = bridgeOrigin[1] + PLANK.top - sag - track.height;
export const stage = new Stage({
  id: 'afl_03_lolos',
  origin: [...bridgeOrigin],
  pace: 1,
  seed: 1887,
  lines,
});
export const { show, cue, inSet } = stage;
export const lever = bridgeLever(stage);
export const jack = stage.person('jack', {
  look: 'farmer_jack',
  x: 0,
  z: JACK_Z,
  y: PLANK.top,
  yaw: 180,
  seed: 1,
  spot: false,
  space: lever.on(JACK_Z),
});
export const sergeant = stage.person('sersan', {
  look: 'redrock_sergeant',
  x: 0,
  z: SERGEANT_Z,
  y: PLANK.top,
  yaw: 0,
  scale: 1.1,
  seed: 4,
  spot: false,
  space: lever.on(SERGEANT_Z),
});
export const captain = stage.person('kapten', { look: 'redrock_captain', x: 0.98, z: -0.74, yaw: -17, scale: 1.05, seed: 7 });
export const recruit = stage.person('rekrut', { look: 'redrock_recruit', x: 2.02, z: -0.74, yaw: -8, scale: 0.95, seed: 9 });
export const span = { from: -30, to: 1e6 };
export const bonds = new WristBonds(stage, jack, { ...span, free: { right: FREE, left: CLEAR - 4, ease: 7 } });
export const bottle = new Pendant(stage, jack, medicineBottle, { ...span, length: 0.15 });
export const END = track.from + track.samples.length - 1;
