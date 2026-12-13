/**
 * nucleonWorldPack.ts — Paket Master Open-World `nucleon_metro` (Siang Hari, GTA-Scale, 100% Fisika).
 * Berisi 12 titik teleportasi strategis mencakup Tol 2,4 km, 172 Billboard, Gunung & Mansion Crestwood,
 * Kota Metropolis 64 Gedung, Showroom Nucleon X-1, SPBU, EV Hub, Bengkel, Fasilitas Dry-Cask, PLTN, & Bandara.
 */
import { RIGMO_FORMAT_ID, RIGMO_VERSION, type RigmoFile, type RigmoProject } from './rigmoFormat';
import { FPS } from './scene';
import { NUCLEON_WORLD_MAP_ID } from '../sim/nucleonWorld';
import { buildNucleonScene01Doc } from './wi_01/nucleonScene01Doc';
import { buildNucleonScene02Doc } from './wi_01/nucleonScene02Doc';
import { buildNucleonScene03Doc } from './wi_01/nucleonScene03Doc';
import { buildNucleonScene04Doc } from './wi_01/nucleonScene04Doc';

export function buildNucleonWorldPack(): RigmoFile {
  const scene01Project = buildNucleonScene01Doc();
  const scene02Project = buildNucleonScene02Doc();
  const scene03Project = buildNucleonScene03Doc();
  const scene04Project = buildNucleonScene04Doc();
  const showcaseProject: RigmoProject = {
    id: 'nw_free_explore',
    title: 'Open World · Eksplorasi Bebas Map & Model',
    summary: 'Eksplorasi bebas map master siang hari: tol 2,4 km, 172 billboard, gunung bermansion, metropolis 64 gedung, teluk pesisir, & bandara.',
    fps: FPS,
    duration: FPS * 30,
    workArea: [0, FPS * 30],
    aiStage: {
      actors: [
        {
          id: 'hero',
          character: 'eli',
          name: 'Triliuner',
          x: 4.5,
          z: -380,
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
      workCamera: {
        yaw: 0.28,
        pitch: 0.22,
        dist: 36,
        target: [12, 8, -260],
      },
      cameras: [],
      cuts: [],
    },
  };

  return {
    format: RIGMO_FORMAT_ID,
    version: RIGMO_VERSION,
    savedAt: new Date().toISOString(),
    title: 'WHAT IF · Mobil Tenaga Nuklir (Scene 01 + Open World)',
    map: {
      id: NUCLEON_WORLD_MAP_ID,
      name: 'Nucleon Metro · Kota, Gunung Mansion, Tol & Bandara',
      base: 'empty',
      groundStyle: 'grass',
      theme: 'light',
      navBounds: { x0: -260, z0: -280, x1: 320, z1: 280 },
      spawn: { x: 4.5, z: -380, headingDeg: 0 },
      hazards: false,
      arenaNpcs: false,
      teleports: [
        { id: 'hwy_south', label: 'Jalan Tol Selatan (GT V12 & Billboard)', x: 4.5, z: -380, headingDeg: 0 },
        { id: 'hero_bb', label: 'Hero Billboard NUCLEON X-1', x: 14, z: -265, headingDeg: 18 },
        { id: 'mtn_gate', label: 'Gerbang Jalan Gunung Crestwood', x: 20, z: -640, headingDeg: 82 },
        { id: 'mansion', label: 'Mansion Bukit Crestwood (+42 m)', x: 222, z: -350, headingDeg: 90, y: 42.25 },
        { id: 'city_cbd', label: 'Metropolis CBD (64 Gedung)', x: 65, z: 180, headingDeg: 45 },
        { id: 'showroom', label: 'Showroom Nucleon X-1 & Ford 1958', x: 70, z: 240, headingDeg: 90 },
        { id: 'spbu_ev', label: 'SPBU & EV Supercharger Hub (Tol)', x: -34, z: 205, headingDeg: -90 },
        { id: 'workshop', label: 'Bengkel Pribadi & Sasis', x: 256, z: 480, headingDeg: 90 },
        { id: 'dry_cask', label: 'Fasilitas Servis & Dry-Cask Nuklir', x: 545, z: 840, headingDeg: 90 },
        { id: 'airport_term', label: 'Bandara Internasional & Runway', x: -185, z: 0, headingDeg: -90 },
        { id: 'vip_hangar', label: 'Hanggar VIP & Jet Pribadi', x: -280, z: -330, headingDeg: 90 },
        { id: 'coastal_bay', label: 'Teluk Pesisir · Superyacht 70 m & Pulau Pribadi', x: -575, z: -860, headingDeg: -135 },
        { id: 'pltn', label: 'PLTN Regional & Menara Pendingin', x: -245, z: 820, headingDeg: -90 },
      ],
      elements: [],
    },
    customCurvePresets: [],
    activeProjectId: scene01Project.id,
    projects: [scene01Project, scene02Project, scene03Project, scene04Project, showcaseProject],
  };
}
