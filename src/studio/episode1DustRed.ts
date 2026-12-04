import { MAP_INFO } from '../sim/world';
import type { Expression } from '../sim/face';
import { CAM_PALETTE, createDefaultCamera, makeCurve, RIGMO_FORMAT_ID, RIGMO_VERSION, type CamLensKey, type CamShakeKey, type CamTransformKey, type CamCut, type RigmoCamera, type RigmoFile, type RigmoProject } from './rigmoFormat';
import { FPS, type Actor, type HorseActor, type SceneKey, type V3 } from './scene';
import type { Gesture } from './cast';

const DURATION = 80 * FPS;
const makeMove = (id: string, frame: number, actor: string, x: number, z: number, heading: number, y?: number): SceneKey => ({
  kind: 'move', id, frame, actor, x, z, heading, ...(y === undefined ? {} : { y }),
});
const makePose = (id: string, frame: number, actor: string, pose: Gesture, expression: Expression): SceneKey => ({
  kind: 'pose', id, frame, actor, pose, expression, left: 0, right: 0, head: 0,
});
const makeLine = (id: string, frame: number, actor: string, text: string): SceneKey => ({ kind: 'line', id, frame, actor, text });

function followKey(
  id: string,
  frame: number,
  eye: V3,
  followOffset: V3,
  curve: 'cubicInOut' | 'hold',
  smoothness = 0.16,
): CamTransformKey {
  return {
    id,
    frame,
    eye,
    aimMode: 'followActor',
    target: [0, 0, 0],
    followOffset,
    followLocal: false,
    actorId: 'mara',
    actorBone: 'chest',
    smoothness,
    curve: makeCurve(curve),
  };
}

function pointKey(id: string, frame: number, eye: V3, target: V3, curve: 'cubicInOut' | 'hold'): CamTransformKey {
  return {
    id,
    frame,
    eye,
    aimMode: 'point',
    target,
    followOffset: [0, 0, 0],
    followLocal: false,
    actorId: null,
    actorBone: 'chest',
    smoothness: 0,
    curve: makeCurve(curve),
  };
}

function followActorKey(
  id: string,
  frame: number,
  eye: V3,
  followOffset: V3,
  actorId: string,
  actorBone: 'head' | 'chest' | 'pelvis',
  curve: 'cubicInOut' | 'hold',
): CamTransformKey {
  return {
    id,
    frame,
    eye,
    aimMode: 'followActor',
    target: [0, 0, 0],
    followOffset,
    followLocal: false,
    actorId,
    actorBone,
    smoothness: 0.13,
    curve: makeCurve(curve),
  };
}

function cinematicCamera(cam: RigmoCamera, aperture: number, exposure = 0.2) {
  cam.aperture = aperture;
  cam.exposure = exposure;
  cam.autoFocus = true;
  cam.motionBlur = 0.18;
}

export function buildEpisode1DustRedPack(): RigmoFile {
  const actors: Actor[] = [
    {
      id: 'mara', character: 'mara', name: 'Mara Quinn', x: 74, z: 0, y: 0, heading: -90,
      pose: 'idle', expression: 'focus', left: 0, right: 0, head: 0,
    },
    {
      id: 'eli', character: 'eli', name: 'Deputi Eli', x: -3.4, z: 2.4, y: 0, heading: 130,
      pose: 'idle', expression: 'shock', left: 0, right: 0, head: 0,
    },
    {
      id: 'moe', character: 'moe', name: 'Moe', x: -16.8, z: 13.2, y: 0.3, heading: 90,
      pose: 'idle', expression: 'neutral', left: 0, right: 0, head: 0,
    },
    {
      id: 'vance', character: 'vance', name: 'Walikota Vance', x: -12.5, z: 6.55, y: 3.46, heading: 180,
      pose: 'fold', expression: 'smirk', left: 0, right: 0, head: 0,
    },
  ];

  const horses: HorseActor[] = [
    { id: 'copper', name: 'Copper', coat: 'chestnut', x: 74, z: 0, y: 0, heading: -90, initialRider: 'mara' },
  ];

  const keys: SceneKey[] = [
    // Mara crosses the open Main Street from the station side; the rider and horse share a clean, straight route.
    { kind: 'sound', id: 'dm01_snd_train', frame: 0, sound: 'trainWhistle', gain: 0.62 },
    { kind: 'horseMove', id: 'dm01_hm_01', frame: 0, horse: 'copper', x: 52, z: 0, speed: 8.6, directVelocity: true, spur: true },
    { kind: 'horseMove', id: 'dm01_hm_02', frame: 60, horse: 'copper', x: 27, z: 0, speed: 8.8, directVelocity: true, spur: true },
    { kind: 'horseMove', id: 'dm01_hm_03', frame: 132, horse: 'copper', x: 4, z: 0, speed: 7.4, directVelocity: true, spur: true },
    makeMove('dm01_mv_mara_52', 60, 'mara', 52, 0, -90),
    makeMove('dm01_mv_mara_27', 132, 'mara', 27, 0, -90),
    makeMove('dm01_mv_mara_04', 198, 'mara', 4, 0, -90),
    { kind: 'horseAction', id: 'dm01_ha_slide', frame: 198, horse: 'copper', action: 'slidingStop' },
    { kind: 'sound', id: 'dm01_snd_skid', frame: 202, sound: 'impact', gain: 0.38 },
    { kind: 'horseAction', id: 'dm01_ha_stop', frame: 218, horse: 'copper', action: 'stop' },
    { kind: 'dismount', id: 'dm01_dm_mara', frame: 226, actor: 'mara', horse: 'copper' },
    makeMove('dm01_mv_mara_ground', 226, 'mara', 4, 0, -90),
    makeMove('dm01_mv_mara_eli', 276, 'mara', 0.6, -1.2, -50),
    makePose('dm01_pose_eli_shock', 232, 'eli', 'shockBack', 'shock'),
    makePose('dm01_pose_eli_talk', 248, 'eli', 'talk', 'focus'),
    makeLine('dm01_01', 248, 'eli', 'Mara... peti emasnya kosong. Sheriff Walt juga hilang.'),
    makePose('dm01_pose_mara_talk', 390, 'mara', 'talk', 'focus'),
    makeLine('dm01_02', 390, 'mara', 'Keretanya masuk terkunci. Siapa yang memegang kuncinya?'),
    makePose('dm01_pose_eli_point', 506, 'eli', 'point', 'focus'),
    makeLine('dm01_03', 510, 'eli', 'Walt. Terakhir terlihat menuju saloon.'),

    // Saloon interior: the set is already furnished; the unfinished houses are never needed for this episode.
    makeMove('dm01_mv_mara_saloon_door', 470, 'mara', -12.5, 7.8, 0, 0.3),
    makeMove('dm01_mv_mara_saloon_in', 520, 'mara', -13.3, 11.5, 0, 0.3),
    makeMove('dm01_mv_eli_saloon_door', 470, 'eli', -12.5, 7.0, 0, 0.3),
    makeMove('dm01_mv_eli_saloon_in', 520, 'eli', -11.8, 10.2, 20, 0.3),
    makePose('dm01_pose_moe_talk_1', 606, 'moe', 'talk', 'focus'),
    makeLine('dm01_04', 610, 'moe', 'Jangan cari di stasiun. Gerbong itu kosong sebelum peluit pertama.'),
    makePose('dm01_pose_mara_talk_2', 778, 'mara', 'talk', 'focus'),
    makeLine('dm01_05', 782, 'mara', 'Kau melihat siapa yang turun?'),
    makePose('dm01_pose_moe_fold', 846, 'moe', 'fold', 'sad'),
    makeLine('dm01_06', 850, 'moe', 'Walikota Vance. Sendirian. Membawa kunci cadangan.'),
    { kind: 'sound', id: 'dm01_snd_card', frame: 812, sound: 'click', gain: 0.7 },

    // Sheriff office and cell: clue discovery without requiring any unfinished building.
    makeMove('dm01_mv_mara_sheriff_door', 874, 'mara', 37.8, -8.4, 180, 0.3),
    makeMove('dm01_mv_mara_sheriff_in', 920, 'mara', 37.0, -12.1, 180, 0.3),
    makeMove('dm01_mv_eli_sheriff_door', 874, 'eli', 38.8, -8.5, 180, 0.3),
    makeMove('dm01_mv_eli_sheriff_in', 920, 'eli', 38.4, -11.7, 180, 0.3),
    makePose('dm01_pose_mara_inspect', 1044, 'mara', 'inspect', 'focus'),
    makeLine('dm01_07', 1080, 'mara', 'Gembok utuh. Tidak ada darah. Walt pergi sendiri.'),
    makePose('dm01_pose_eli_point_2', 1216, 'eli', 'point', 'shock'),
    makeLine('dm01_08', 1220, 'eli', 'Tapi jejaknya berhenti di depan saloon.'),

    // Return to the saloon street: Vance has been watching from the finished balcony.
    makeMove('dm01_mv_mara_street', 1380, 'mara', -10.0, 4.4, 0, 0.3),
    makeMove('dm01_mv_eli_street', 1380, 'eli', -8.0, 4.9, 0, 0.3),
    makePose('dm01_pose_vance_tip', 1476, 'vance', 'tip', 'smirk'),
    makeLine('dm01_09', 1512, 'vance', 'Mara Quinn. Kuharap badai gurun sudah menghapus jejakmu.'),
    makePose('dm01_pose_mara_draw', 1656, 'mara', 'draw', 'angry'),
    makeLine('dm01_10', 1660, 'mara', 'Belum. Emasnya tidak pernah meninggalkan kota.'),
    makePose('dm01_pose_vance_draw', 1764, 'vance', 'draw', 'smirk'),
    makeLine('dm01_11', 1770, 'vance', 'Maka kau tahu kenapa sheriff harus hilang.'),
    { kind: 'sound', id: 'dm01_snd_final_bell', frame: 1890, sound: 'bell', gain: 0.9 },
  ].sort((a, b) => a.frame - b.frame || a.id.localeCompare(b.id));

  const horseCam = createDefaultCamera('dm01_cam_horse', '01 · 20mm Ultrawide Horse Position Follow', CAM_PALETTE[0], [78.2, 1.8, 3.0], [74, 1.22, 0], 20);
  horseCam.aimMode = 'followActor';
  horseCam.target = [0, 0, 0];
  horseCam.followOffset = [4.2, 1.8, 3.0];
  horseCam.followLocal = false;
  horseCam.actorId = 'mara';
  horseCam.actorBone = 'chest';
  horseCam.smoothness = 0.16;
  cinematicCamera(horseCam, 3.0, 0.18);
  horseCam.transformKeys = [
    followKey('dm01_cam_horse_t0', 0, [78.2, 1.8, 3.0], [4.2, 1.8, 3.0], 'cubicInOut'),
    followKey('dm01_cam_horse_t1', 198, [7.8, 1.7, 2.7], [3.8, 1.7, 2.7], 'cubicInOut'),
    followKey('dm01_cam_horse_t2', 232, [7.2, 1.6, 2.0], [3.2, 1.6, 2.0], 'hold', 0.12),
  ];
  const horseLens: CamLensKey[] = [
    { id: 'dm01_cam_horse_l0', frame: 0, focal: 20, roll: 0, projection: 'perspective', curve: makeCurve('cubicInOut') },
    { id: 'dm01_cam_horse_l1', frame: 198, focal: 24, roll: 0, projection: 'perspective', curve: makeCurve('cubicInOut') },
    { id: 'dm01_cam_horse_l2', frame: 232, focal: 28, roll: 0, projection: 'perspective', curve: makeCurve('hold') },
  ];
  horseCam.lensKeys = horseLens;
  const horseShake: CamShakeKey[] = [
    { id: 'dm01_cam_horse_s0', frame: 0, shake: 0.025, shakeFreq: 3.2, curve: makeCurve('hold') },
    { id: 'dm01_cam_horse_s1', frame: 196, shake: 0.14, shakeFreq: 8, curve: makeCurve('expoOut') },
    { id: 'dm01_cam_horse_s2', frame: 230, shake: 0.018, shakeFreq: 3, curve: makeCurve('cubicInOut') },
  ];
  horseCam.shakeKeys = horseShake;

  const streetCam = createDefaultCamera('dm01_cam_street', '02 · Main Street Two-Shot', CAM_PALETTE[1], [4.7, 2.0, 4.8], [0.5, 1.2, 0.4], 36);
  cinematicCamera(streetCam, 4.2, 0.1);
  streetCam.transformKeys = [
    pointKey('dm01_cam_street_t0', 240, [4.7, 2.0, 4.8], [0.5, 1.2, 0.4], 'cubicInOut'),
    pointKey('dm01_cam_street_t1', 480, [2.5, 1.9, 4.1], [-0.3, 1.18, 0.5], 'hold'),
  ];

  const saloonCam = createDefaultCamera('dm01_cam_saloon', '03 · Red Saloon Interior', CAM_PALETTE[2], [-7.4, 2.35, 16.4], [-12.0, 1.25, 11.2], 32);
  cinematicCamera(saloonCam, 6.0, 0.24);
  saloonCam.transformKeys = [
    pointKey('dm01_cam_saloon_t0', 600, [-7.4, 2.35, 16.4], [-12.0, 1.25, 11.2], 'cubicInOut'),
    pointKey('dm01_cam_saloon_t1', 1020, [-9.0, 1.95, 14.4], [-12.2, 1.22, 11.1], 'hold'),
  ];

  const officeCam = createDefaultCamera('dm01_cam_office', '04 · Sheriff Office Clue', CAM_PALETTE[3], [34.4, 2.0, -9.3], [37.3, 1.3, -13.6], 38);
  cinematicCamera(officeCam, 5.0, 0.16);
  officeCam.transformKeys = [
    pointKey('dm01_cam_office_t0', 1020, [34.4, 2.0, -9.3], [37.3, 1.3, -13.6], 'cubicInOut'),
    pointKey('dm01_cam_office_t1', 1440, [36.0, 1.75, -11.0], [37.3, 1.34, -13.0], 'hold'),
  ];

  const vanceCam = createDefaultCamera('dm01_cam_vance', '05 · Balcony Reveal 65mm Position Follow', CAM_PALETTE[4], [-9.8, 4.2, 3.2], [-12.5, 4.9, 6.55], 65);
  vanceCam.aimMode = 'followActor';
  vanceCam.target = [0, 0, 0];
  vanceCam.followOffset = [2.7, 0.8, -3.4];
  vanceCam.followLocal = false;
  vanceCam.actorId = 'vance';
  vanceCam.actorBone = 'head';
  vanceCam.smoothness = 0.13;
  cinematicCamera(vanceCam, 12, 0.2);
  vanceCam.transformKeys = [
    followActorKey('dm01_cam_vance_t0', 1450, [-9.8, 4.2, 3.2], [2.7, 0.8, -3.4], 'vance', 'head', 'cubicInOut'),
    followActorKey('dm01_cam_vance_t1', 1632, [-10.8, 4.4, 4.0], [1.7, 0.9, -2.4], 'vance', 'head', 'hold'),
  ];
  vanceCam.lensKeys = [
    { id: 'dm01_cam_vance_l0', frame: 1450, focal: 58, roll: 0, projection: 'perspective', curve: makeCurve('cubicInOut') },
    { id: 'dm01_cam_vance_l1', frame: 1632, focal: 72, roll: -0.8, projection: 'perspective', curve: makeCurve('hold') },
  ];

  const maraCam = createDefaultCamera('dm01_cam_mara', '06 · Mara Close-Up', CAM_PALETTE[5], [-8.8, 1.55, 6.8], [-12.4, 1.45, 7.6], 58);
  cinematicCamera(maraCam, 10, 0.14);
  maraCam.transformKeys = [
    pointKey('dm01_cam_mara_t0', 1660, [-8.8, 1.55, 6.8], [-12.4, 1.45, 7.6], 'cubicInOut'),
    pointKey('dm01_cam_mara_t1', 1770, [-9.7, 1.5, 7.0], [-12.7, 1.45, 7.9], 'hold'),
  ];

  const cameras: RigmoCamera[] = [horseCam, streetCam, saloonCam, officeCam, vanceCam, maraCam];
  const cuts: CamCut[] = [
    { id: 'dm01_cut_01', frame: 0, cameraId: horseCam.id, label: '01 · Debu di Rel — Horseback Ultrawide' },
    { id: 'dm01_cut_02', frame: 240, cameraId: streetCam.id, label: '02 · Peti Kosong di Main Street' },
    { id: 'dm01_cut_03', frame: 600, cameraId: saloonCam.id, label: '03 · Rahasia Red Saloon' },
    { id: 'dm01_cut_04', frame: 1020, cameraId: officeCam.id, label: '04 · Kantor Sheriff Terkunci' },
    { id: 'dm01_cut_05', frame: 1450, cameraId: vanceCam.id, label: '05 · Walikota di Balkon' },
    { id: 'dm01_cut_06', frame: 1660, cameraId: maraCam.id, label: '06 · Jawaban Mara' },
    { id: 'dm01_cut_07', frame: 1770, cameraId: vanceCam.id, label: '07 · Cliffhanger — Sheriff Harus Hilang' },
  ];

  const project: RigmoProject = {
    id: 'debu_merah_ep01',
    title: 'DEBU MERAH · Episode 01: Kereta Tanpa Emas',
    summary: 'Mara Quinn memacu kudanya ke Dust Creek saat gerbong emas tiba kosong dan Sheriff Walt lenyap. Jejak debu merah menuntunnya ke saloon, kantor sheriff, dan seorang walikota yang terlalu tenang.',
    fps: FPS,
    duration: DURATION,
    workArea: [0, DURATION],
    audioMood: 'mystery',
    aiStage: { actors, horses, keys },
    cinematography: {
      aspect: '2.39:1',
      passepartout: 0.88,
      guides: 'thirds',
      workCamera: { eye: [83, 5.2, 9], yaw: -0.72, pitch: 0.22, dist: 13, target: [55, 1.3, 0] },
      cameras,
      cuts,
    },
  };

  return {
    format: RIGMO_FORMAT_ID,
    version: RIGMO_VERSION,
    savedAt: new Date().toISOString(),
    title: 'DEBU MERAH — Episode 01: Kereta Tanpa Emas',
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
    activeProjectId: project.id,
    projects: [project],
  };
}
