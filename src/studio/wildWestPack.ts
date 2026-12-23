import { buildHome } from './lastBloom/home/scene';
/**
 * wildWestPack.ts — Paket map Wild West autentik (base `town`, tanpa elemen tambahan) berisi Episode 1 dan pembuka Dead or Alive.
 */
import { MAP_INFO } from '../sim/world';
import { type RigmoFile } from './rigmoFormat';
import { buildS01 } from './ww_ep01/s01ColdOpen';

import { buildOpening } from './blackwoodPack';
import { OPENING } from '../sim/blackwood/marks';
import { buildSilverCut } from './beforeTheRope/s01/scene';
import { SILVER_CUT } from './beforeTheRope/s01/marks';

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
    projects: [buildS01(), buildOpening()],
  };
}

// Backwards-compatible shortcut. Both menu entries now open the same Wild West file.
export function buildBlackwoodPack(): RigmoFile {
  const file = buildWildWestPack();
  file.activeProjectId = OPENING;
  return file;
}

// Before the Rope: proyek film sendiri di atas peta Wild West (base `town`), seperti Dead Eye.
// `map.id` = id proyek; sesi mengenali proyek aktif dari id ini.
export const BEFORE_THE_ROPE_ID = 'before_the_rope';
export function buildBeforeTheRopePack(): RigmoFile {
  const file = buildWildWestPack();
  file.title = 'Before the Rope';
  file.map.id = BEFORE_THE_ROPE_ID;
  file.map.name = 'Wild West';
  file.map.townExtras = false;
  file.projects = [buildSilverCut()];
  file.activeProjectId = SILVER_CUT;
  return file;
}

import { buildBloom } from './lastBloom/scene';
import { buildGoldRun } from './lastBloom/goldRun/scene';
export function buildLastBloomPack(): RigmoFile {
  const file = buildWildWestPack();
  file.title = 'The Last Bloom';
  file.map.look = 'wp07';
  file.projects = [buildGoldRun(), buildBloom(), buildHome()];
  file.activeProjectId = file.projects[0].id;
  return file;
}
