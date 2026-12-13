/**
 * np01Pack.ts — Pack dokumenter "Your Brain Can Literally Rewire Itself" (neuroplasticity, 16:9).
 * Peta `np01_brain`: ruang hitam dengan kepala karakter, kolom korteks mikro, dan otak utuh.
 * Brief: naskah/np01_neuroplasticity/BRIEF.md
 */
import { RIGMO_FORMAT_ID, RIGMO_VERSION, type RigmoFile } from './rigmoFormat';
import { NP01_MAP_ID } from '../sim/np01/timeline';
import { buildNp01Scene01 } from './np01/s01Doc';
import { buildNp01Scene02 } from './np01/s02Doc';

export function buildNp01Pack(): RigmoFile {
  const s01 = buildNp01Scene01();
  const s02 = buildNp01Scene02();
  return {
    format: RIGMO_FORMAT_ID,
    version: RIGMO_VERSION,
    savedAt: new Date().toISOString(),
    title: 'NP01 · Your Brain Can Literally Rewire Itself',
    map: {
      id: NP01_MAP_ID,
      name: 'Otak · Neuron · Sinaps (np01)',
      base: 'empty',
      groundStyle: 'grass',
      theme: 'light',
      navBounds: { x0: -4.4, z0: -44, x1: 4.4, z1: 45 },
      spawn: { x: 0, z: 40, headingDeg: 180 },
      hazards: false,
      arenaNpcs: false,
      teleports: [
        { id: 'front', label: 'Sisi terbuka ruang (kamera)', x: 0, z: 7, headingDeg: 180 },
        { id: 'piano', label: 'Grand piano', x: 1.0, z: 0.6, headingDeg: 135 },
        { id: 'lab', label: 'Laboratorium (Scene 2)', x: 0, z: -34, headingDeg: 180 },
      ],
      elements: [],
    },
    customCurvePresets: [],
    activeProjectId: s01.id,
    projects: [s01, s02],
  };
}
