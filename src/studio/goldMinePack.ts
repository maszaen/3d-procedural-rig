/**
 * goldMinePack.ts — Paket konten "Tambang Emas" (9:16, edukasi). Peta `gold_mine` dibangun kode (src/sim/goldMine.ts).
 */
import { type RigmoFile } from './rigmoFormat';
import { GOLD_MINE_MAP_ID } from '../sim/goldMine';
import { buildGM02Blasting, GM02_ID } from './gm_02/drillingBlastingDoc';

export function buildGoldMinePack(): RigmoFile {
  return {
    format: 'rigmo-max',
    version: 2,
    savedAt: new Date().toISOString(),
    title: 'Tambang Terbuka — Drilling & Blasting Documentary',
    map: {
      id: GOLD_MINE_MAP_ID,
      name: 'Tambang Terbuka (Drilling & Blasting)',
      base: 'empty',
      theme: 'light',
      navBounds: { x0: -160, z0: -130, x1: 430, z1: 130 },
      spawn: { x: 128, z: -36, headingDeg: -90 },
      teleports: [
        { id: 'gm_rim', label: 'Dekat bibir pit (kendaraan)', x: 128, z: -36, headingDeg: -90 },
        { id: 'gm_pit', label: 'Dasar pit (excavator & bench lingkaran)', x: -30, z: 2, headingDeg: -90, y: -15.5 },
        { id: 'gm_road', label: 'Jalan angkut (truk HT-07)', x: 148, z: -50, headingDeg: -110 },
        { id: 'gm_pad', label: 'ROM pad / crusher', x: 200, z: -45, headingDeg: 0 },
        { id: 'gm_plant', label: 'Pabrik (mill & CIL)', x: 230, z: 50, headingDeg: 90 },
      ],
      hazards: false,
      arenaNpcs: false,
      elements: [],
    },
    customCurvePresets: [],
    activeProjectId: GM02_ID,
    projects: [buildGM02Blasting()],
  };
}
