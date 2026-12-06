/**
 * deadEyePack.ts — Paket series DEAD EYE (peta Wild West base `town` + properti adegan), Episode 1.
 * Batas navigasi diperluas sampai Port Belle Rive (x ≤ 1135) agar kuda & aktor bisa mencari jalan di gurun timur.
 */
import { MAP_INFO } from '../sim/world';
import { type RigmoFile } from './rigmoFormat';
import { buildDE01S01, DE01_S01_PROPS } from './de_ep01/s01BukanDiSini';

export const DEAD_EYE_MAP_ID = 'dead_eye';

export function buildDeadEyePack(): RigmoFile {
  return {
    format: 'rigmo-max',
    version: 2,
    savedAt: new Date().toISOString(),
    title: 'Dead Eye',
    map: {
      id: DEAD_EYE_MAP_ID,
      name: 'Dead Eye — Wild West',
      base: 'town',
      groundStyle: 'grass',
      theme: 'light',
      navBounds: { x0: -330, z0: -215, x1: 1135, z1: 60 },
      spawn: { x: 915, z: 22.5, headingDeg: 90 },
      teleports: [
        ...MAP_INFO.town.teleports,
        { id: 'de_gate', label: 'Dead Eye · Gapura Belle Rive (S01)', x: 915, z: 22.5, headingDeg: 90 },
      ],
      hazards: false,
      arenaNpcs: false,
      elements: [...DE01_S01_PROPS],
    },
    customCurvePresets: [],
    activeProjectId: 'de01_s01',
    projects: [buildDE01S01()],
  };
}
