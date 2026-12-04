import { MAP_INFO } from '../sim/world';
import { SceneBuilder } from './filmNo9/filmBuilder';
import { RIGMO_FORMAT_ID, RIGMO_VERSION, type RigmoFile, type RigmoProject } from './rigmoFormat';

const EPISODE_SECONDS = 20 * 60;
const SCENE_SECONDS = 120;

/**
 * Scene 01 is intentionally built alone first. Add the next scene only after this one
 * has passed a real-app visual and horse-anomaly check.
 */
function buildScene01StationRunaway(): RigmoProject {
  const s = new SceneBuilder({
    id: 'sumbu_s01_station',
    title: '01 · Kuda Tanpa Penunggang',
    summary: 'Di peron Dust Creek, Clara mengejar kuda tanpa penunggang dan menemukan segel dinamit menuju Sump 12.',
    durationSec: SCENE_SECONDS,
    audioMood: 'chase',
    workEye: [59, 8, 18],
    workTarget: [76, 1.2, 1],
  });

  s.addActor({
    id: 'clara', character: 'clara', name: 'Clara', x: 61, z: -2, heading: 90,
    pose: 'focus', expression: 'focus',
  })
    .addActor({
      id: 'eli', character: 'eli', name: 'Deputi Eli', x: 77, z: 4.5, y: 0, heading: -90,
      pose: 'idle', expression: 'focus',
    })
    .addHorse({ id: 'blaze', name: 'Blaze', coat: 'chestnut', x: 61, z: -2, heading: 90, initialRider: 'clara' })
    .addHorse({ id: 'ghost', name: 'Ghost', coat: 'dappleGray', x: 82, z: -10, y: 0.4, heading: 0 });

  // Both horses use the existing NavGrid + 120 Hz HorseLocomotion path; no leg or hoof pose keys.
  s.horseMove('blaze', 0.0, 72, -2, 6.8, { spur: true })
    .horseMove('blaze', 1.8, 78, -2, 7.2, { spur: true })
    .horseMove('blaze', 3.2, 81, 0, 6.2, { spur: true })
    .horseMove('blaze', 4.3, 81, 6, 6.8, { spur: true })
    .horseAction('blaze', 4.8, 'slidingStop')
    .sound(4.85, 'impact', 0.45)
    .horseAction('blaze', 7.0, 'stop')
    .dismount('clara', 'blaze', 8.6, { isBraking: true })
    .horseMove('ghost', 0.0, 82, -2, 6.4)
    .horseMove('ghost', 1.8, 82, 5, 5.8)
    .horseMove('ghost', 3.6, 82, 7, 2.4)
    .horseAction('ghost', 5.4, 'stop')
    .horseAction('ghost', 6.0, 'rear')
    .move('clara', 13.0, 81, 4.2, -125, 0.4)
    .pose('eli', 17.5, 'point', 'focus')
    .line('eli', 18.5, 'Clara, kuda itu datang tanpa penunggang.')
    .pose('clara', 32.0, 'inspect', 'focus')
    .line('clara', 34.0, 'Tali pelananya robek. Bukan kecelakaan.')
    .pose('eli', 52.0, 'inspect', 'surprise')
    .sound(52.0, 'click', 0.7)
    .line('eli', 54.0, 'Segel dinamit nomor dua belas. Ini kiriman tambang.')
    .pose('clara', 67.0, 'talk', 'focus')
    .line('clara', 69.0, 'Tambang itu tutup sejak musim dingin.')
    .pose('eli', 84.0, 'point', 'shock')
    .line('eli', 86.0, 'Ada satu peti lagi hilang dari gudang.')
    .move('clara', 89.5, 81, 5.2, 90, 0.4)
    .mount('clara', 'blaze', 91.5, 'standing')
    .horseMove('blaze', 94.0, 72, 2, 5.8, { spur: true })
    .horseMove('blaze', 100.0, 63, 0, 6.2, { spur: true })
    .horseAction('ghost', 103.0, 'stop')
    .pose('clara', 103.0, 'tip', 'focus')
    .line('clara', 105.0, 'Kalau begitu kita ikuti jejak rodanya.')
    .horseMove('blaze', 111.0, 59, 0, 4.8)
    .sound(112.0, 'trainWhistle', 0.5);

  s.addShot({
    id: 's01_sh01', label: '01 · 20mm Horseback Position Follow', startSec: 0, endSec: 4.8,
    eye: [55, 2.8, 2.2], aimMode: 'followActor', actorId: 'clara', actorBone: 'chest',
    followOffset: [-6.0, 2.6, 4.0], followLocal: false, smoothness: 0.16,
    focal: 20, toFocal: 22, toFollowOffset: [-4.8, 2.3, 3.5], curve: 'cubicInOut',
  })
    .addShot({
      id: 's01_sh02', label: '02 · Low Tracking Sliding Stop', startSec: 4.8, endSec: 8.8,
      eye: [85, 0.9, -2.5], target: [81, 1.1, 2.0], toEye: [83.5, 1.05, 3.5], toTarget: [81, 1.2, 6],
      focal: 38, toFocal: 44, roll: -1.1, toRoll: 0, curve: 'expoOut',
      shakeAtSec: [{ sec: 4.85, amp: 0.12, freq: 10 }],
    })
    .addShot({
      id: 's01_sh03', label: '03 · Station Establishing Wide', startSec: 8.8, endSec: 18,
      eye: [88, 3.0, -5], target: [81, 1.4, 3], toEye: [86, 2.6, 3], toTarget: [81, 1.35, 4.2],
      focal: 28, toFocal: 32, aperture: 2.4, curve: 'cubicInOut',
    })
    .addShot({
      id: 's01_sh04', label: '04 · Clara and Eli Two-Shot', startSec: 18, endSec: 32,
      eye: [88, 2.8, 5.5], target: [79.5, 1.3, 3.5], toEye: [86, 2.4, 6.5], toTarget: [79.5, 1.3, 4.2],
      focal: 30, toFocal: 35, aperture: 3.2, curve: 'cubicInOut',
    })
    .addShot({
      id: 's01_sh05', label: '05 · OTS Eli to Clara', startSec: 32, endSec: 48,
      eye: [84, 2.1, 8.5], aimMode: 'lookActor', actorId: 'clara', actorBone: 'head',
      target: [0, 0, 0], followLocal: false, focal: 50, toEye: [83, 1.9, 7.0], toFocal: 56,
      aperture: 6.5, curve: 'cubicInOut',
    })
    .addShot({
      id: 's01_sh06', label: '06 · Cargo Seal Insert', startSec: 48, endSec: 64,
      eye: [78.2, 1.45, -4.7], target: [80.6, 1.05, -6.0], toEye: [79.0, 1.35, -4.1],
      toTarget: [80.6, 1.02, -6.0], focal: 58, toFocal: 72, aperture: 8.0, curve: 'cubicInOut',
    })
    .addShot({
      id: 's01_sh07', label: '07 · Eli Reads the Shipping Seal', startSec: 64, endSec: 80,
      eye: [85, 2.5, 7.8], aimMode: 'lookActor', actorId: 'eli', actorBone: 'head',
      target: [0, 0, 0], followLocal: false, focal: 52, toEye: [83.5, 2.1, 6.5], toFocal: 60,
      aperture: 6.0, curve: 'cubicInOut',
    })
    .addShot({
      id: 's01_sh08', label: '08 · Standing Mount', startSec: 80, endSec: 94,
      eye: [86, 2.3, 9], aimMode: 'followActor', actorId: 'clara', actorBone: 'chest',
      followOffset: [5.0, 2.3, 3.6], toFollowOffset: [4.5, 2.1, 3.0], followLocal: false,
      focal: 30, toFocal: 34, smoothness: 0.18, curve: 'cubicInOut',
    })
    .addShot({
      id: 's01_sh09', label: '09 · Ride Out on Main Street', startSec: 94, endSec: 110,
      eye: [86, 2.4, 8], aimMode: 'followActor', actorId: 'clara', actorBone: 'chest',
      followOffset: [5.0, 2.4, 3.4], toFollowOffset: [6.0, 2.5, 4.0], followLocal: false,
      focal: 28, toFocal: 32, smoothness: 0.16, curve: 'cubicInOut',
    })
    .addShot({
      id: 's01_sh10', label: '10 · Telephoto Rail Reveal', startSec: 110, endSec: 120,
      eye: [88, 4, -4], target: [85.2, 2.6, -38], toEye: [87.5, 3.4, -6],
      toTarget: [85.2, 2.5, -50], focal: 70, toFocal: 85, aperture: 4.0, curve: 'cubicInOut',
    });

  const project = s.build();
  project.cinematography.aspect = '2.39:1';
  project.cinematography.passepartout = 0.9;
  return project;
}

export function buildSumbuTerakhir20mPack(): RigmoFile {
  const scene01 = buildScene01StationRunaway();
  return {
    format: RIGMO_FORMAT_ID,
    version: RIGMO_VERSION,
    savedAt: new Date().toISOString(),
    title: 'SUMBU TERAKHIR — Work in Progress · Scene 01/10',
    map: {
      id: 'town',
      name: 'Dust Creek · Frontier Town',
      base: 'town',
      groundStyle: 'grass',
      theme: 'dark',
      navBounds: MAP_INFO.town.nav,
      spawn: MAP_INFO.town.spawn,
      teleports: MAP_INFO.town.teleports,
      hazards: false,
      arenaNpcs: false,
      elements: [],
    },
    customCurvePresets: [
      { id: 'western_push', name: 'Western Slow Push', bezier: [0.22, 1.0, 0.36, 1.0] },
      { id: 'dust_snap', name: 'Dust Snap', bezier: [0.12, 0.98, 0.24, 1.0] },
    ],
    activeProjectId: scene01.id,
    projects: [scene01],
  };
}
