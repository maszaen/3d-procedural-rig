/**
 * wildWestPack.ts — Paket map Wild West autentik (base `town`, tanpa elemen tambahan) berisi scene Episode 1.
 */
import { MAP_INFO } from '../sim/world';
import { type RigmoFile } from './rigmoFormat';
import { buildS01 } from './ww_ep01/s01ColdOpen';

export const WILD_WEST_MAP_ID = 'wild_west';

export function buildWildWestPack(): RigmoFile {
  return {
    format: 'rigmo-max',
    version: 2,
    savedAt: new Date().toISOString(),
    title: 'Wild West',
    map: {
      id: WILD_WEST_MAP_ID,
      name: 'Wild West',
      base: 'town',
      groundStyle: 'grass',
      theme: 'light',
      navBounds: MAP_INFO.town.nav,
      spawn: MAP_INFO.town.spawn,
      teleports: MAP_INFO.town.teleports,
      hazards: false,
      arenaNpcs: false,
      elements: [],
    },
    customCurvePresets: [],
    activeProjectId: 'ww01_s01',
    projects: [buildS01()],
  };
}
