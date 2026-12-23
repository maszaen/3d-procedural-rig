import { createDefaultCamera, CAM_PALETTE, type RigmoFile } from './rigmoFormat';
import { at, views, WP07_ID, WP07_FILM_ID } from '../sim/wPit07/plan';
import cameras from './wp07FilmCameras.json';
import { cuts, fps } from '../../mine-film/wp07/film/time.json';

export const WP07_FILM_TITLE = 'W.Pit 07 · Kamera film 49,875 detik';
export function buildWP07FilmPack(): RigmoFile {
  const file = buildWP07Pack();
  const p = file.projects[0];
  file.title = p.title = WP07_FILM_TITLE;
  file.map.id = WP07_FILM_ID;
  file.activeProjectId = p.id = 'wp07_film_cameras';
  p.summary = 'Gold Mine · Dua shot dengan narasi Roxy. Dari pompa, kamera mengikuti aliran hingga sungai tanpa potongan.';
  p.fps = fps;
  p.duration = cuts[cuts.length - 1];
  p.workArea = [0, p.duration];
  p.cinematography = structuredClone(cameras) as unknown as typeof p.cinematography;
  p.previewRecordedMix = true;
  p.cameraWind = 1;
  p.aiStage.music = [{url:'/audio/wp07-roxy-koagulan.mp3', f0:0, f1:p.duration, gain:1, fadeIn:0, fadeOut:0, direct:true}];
  return file;
}

export function buildWP07Pack(): RigmoFile {
  const title = 'Gold Mine · Settling Pond W.Pit 07';
  const id = 'wp07_site';
  const cameras = views.slice(1).map((v, i) => {
    const c = createDefaultCamera(
      'wp07_cam_' + (i + 1),
      v.name,
      CAM_PALETTE[i % CAM_PALETTE.length],
      v.eye,
      v.target,
      26,
    );
    c.aperture = 16;
    return c;
  });
  const stops: [string, number, number, number][] = [
    ['Instalasi PAC', 702, 720, -142],
    ['Sump', 77, 678, -90],
    ['Tanggul tengah', 558, 484, -135],
    ['Titik penaatan', 354, 149, 75],
    ['Sungai', 399, 119, -150],
  ];
  const teleports = stops.map(([label, u, v, headingDeg], i) => {
    const [x, , z] = at(u, 0, v);
    return { label, x, z, id: 'wp07_stop_' + i, headingDeg };
  });
  const { x, z, headingDeg } = teleports[0];
  return {
    format: 'rigmo-max',
    version: 2,
    title,
    savedAt: new Date().toISOString(),
    map: {
      id: WP07_ID,
      name: title,
      base: 'empty',
      theme: 'light',
      navBounds: { x0: -250, z0: -240, x1: 247, z1: 240 },
      spawn: { x, z, headingDeg },
      teleports,
      hazards: false,
      arenaNpcs: false,
      townExtras: false,
      elements: [],
    },
    customCurvePresets: [],
    activeProjectId: id,
    projects: [
      {
        id,
        title,
        summary: 'Peta kerja W.Pit 07 dengan delapan kolam dan instalasi PAC. Kamera tersimpan untuk inspeksi.',
        fps: 24,
        duration: 24,
        workArea: [0, 24],
        aiStage: { actors: [], keys: [] },
        cinematography: {
          aspect: '16:9',
          passepartout: 0,
          guides: 'none',
          workCamera: { yaw: -0.3, pitch: 1.12, dist: 280, target: views[2].target },
          cameras,
          cuts: [],
        },
      },
    ],
  };
}
