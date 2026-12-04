/**
 * wildWestPack.ts — Paket map Wild West autentik (base `town`, tanpa elemen tambahan) dengan satu scene kosong.
 */
import { MAP_INFO } from '../sim/world';
import { CAM_PALETTE, createDefaultCamera, type RigmoFile, type RigmoProject } from './rigmoFormat';
import { FPS, type V3 } from './scene';
import { buildS01 } from './ww_ep01/s01ColdOpen';

export const WILD_WEST_MAP_ID = 'wild_west';

export function buildWildWestPack(): RigmoFile {
  const sp = MAP_INFO.town.spawn;
  const eye: V3 = [sp.x - 6.5, 2.4, sp.z + 8.5];
  const target: V3 = [sp.x, 1.25, sp.z];
  const cam = createDefaultCamera('cam_1', 'Cam 01 · Main', CAM_PALETTE[0], eye, target, 35);
  const duration = FPS * 10;
  const project: RigmoProject = {
    id: 'ww_scene_01',
    title: 'Scene 01',
    summary: '',
    fps: FPS,
    duration,
    workArea: [0, duration],
    aiStage: { actors: [], horses: [], keys: [] },
    cinematography: {
      aspect: '16:9',
      passepartout: 0.86,
      guides: 'thirds',
      workCamera: { eye: [eye[0] - 1.2, eye[1] + 0.3, eye[2] + 1.2], yaw: 0, pitch: 0.25, dist: 6, target },
      cameras: [cam],
      cuts: [{ id: 'cut_1', frame: 0, cameraId: cam.id, label: 'Main' }],
    },
  };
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
    projects: [buildS01(), project],
  };
}
