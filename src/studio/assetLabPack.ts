/**
 * assetLabPack.ts — Pack uji aset glb eksternal (`asset_lab`). Satu proyek eksplorasi bebas di sekitar model uji.
 */
import { RIGMO_FORMAT_ID, RIGMO_VERSION, type RigmoFile, type RigmoProject } from './rigmoFormat';
import { FPS } from './scene';
import { ASSET_LAB_MAP_ID } from '../sim/assetLab';

export function buildAssetLabPack(): RigmoFile {
  const explore: RigmoProject = {
    id: 'lab_explore',
    title: 'Lab · Eksplorasi Rumah Vintage (glb)',
    summary: 'Uji pipeline model glb eksternal: rumah American vintage (CC-BY-NC, uji coba saja).',
    fps: FPS,
    duration: FPS * 30,
    workArea: [0, FPS * 30],
    aiStage: {
      actors: [
        {
          id: 'hero',
          character: 'eli',
          name: 'Penguji',
          x: 0,
          z: -42,
          heading: 0,
          pose: 'idle',
          expression: 'neutral',
          left: 0,
          right: 0,
          head: 0,
        },
      ],
      keys: [],
    },
    cinematography: {
      aspect: '16:9',
      passepartout: 0.85,
      guides: 'thirds',
      workCamera: { yaw: 0.6, pitch: 0.32, dist: 55, target: [0, 3, 0] },
      cameras: [],
      cuts: [],
    },
  };

  return {
    format: RIGMO_FORMAT_ID,
    version: RIGMO_VERSION,
    savedAt: new Date().toISOString(),
    title: 'LAB · Uji Aset glb',
    map: {
      id: ASSET_LAB_MAP_ID,
      name: 'Asset Lab · Rumah Vintage',
      base: 'empty',
      groundStyle: 'grass',
      theme: 'light',
      navBounds: { x0: -90, z0: -90, x1: 90, z1: 90 },
      spawn: { x: 0, z: -42, headingDeg: 0 },
      hazards: false,
      arenaNpcs: false,
      teleports: [
        { id: 'lab_s', label: 'Sisi Selatan (−Z)', x: 0, z: -42, headingDeg: 0 },
        { id: 'lab_n', label: 'Sisi Utara (+Z)', x: 0, z: 42, headingDeg: 180 },
        { id: 'lab_e', label: 'Sisi Timur (+X)', x: 26, z: 0, headingDeg: -90 },
        { id: 'lab_w', label: 'Sisi Barat (−X)', x: -26, z: 0, headingDeg: 90 },
      ],
      elements: [],
    },
    customCurvePresets: [],
    activeProjectId: explore.id,
    projects: [explore],
  };
}
