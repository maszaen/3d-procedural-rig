/**
 * jointLabCases.ts — Real-Time Procedural Motion Review Lab (24 Case Rintangan + Instant Seek + 0.1x Slow-Mo).
 *
 * Arsitektur Tanpa Lag & Real-Time Langsung:
 *  • TIDAK memakai baked keyframe statis — langsung menjalankan kode `Locomotion + Rig + ActionMachine` asli!
 *    Setiap kali logika animasi direvisi, gerakan di seluruh 24 case langsung berubah otomatis.
 *  • Mendukung Slow-Motion super detail (`0.05x`, `0.1x`, `0.2x`, `0.5x`, `1.0x`) dengan interpolasi sub-tick
 *    `blendWorldPoses(prevWorldPose, curWorldPose, alpha)` sehingga di `0.1x` sekalipun gerakan tetap 60–144 FPS mulus!
 *  • Mendukung Seek durasi instan (`seekTime(sec)`) maju/mundur tanpa lag (< 1.5 ms) karena simulasi 120Hz deterministik.
 *  • Seluruh konfigurasi (case aktif, slow-mo speed, mode kamera, indikator sendi, durasi, & status review)
 *    otomatis tersimpan di `localStorage`.
 */
import * as THREE from 'three';
import { ActionMachine, type ActionState } from '../../sim/actionMachine';
import { FIXED_DT } from '../../sim/engine';
import { HorseLocomotion } from '../../sim/horseLocomotion';
import { HorseModel } from '../../sim/horseModel';
import { HorseMountController, type DismountVariant } from '../../sim/horseRider';
import { mountAnomalyLog } from '../../sim/mountAnomalyDetector';
import { Locomotion } from '../../sim/locomotion';
import { clamp, mulberry32 } from '../../sim/mathx';
import { Rig } from '../../sim/rig';
import type { Terrain } from '../../sim/terrain';
import { buildDemoTerrain } from '../../sim/world';
import {
  blendWorldPoses,
  copyWorldPose,
  createWorldPose,
  writeWorldPoseToRig,
  type WorldPose,
} from '../../sim/worldPose';

export interface WaypointCmd {
  atSec: number;
  toX: number;
  toZ: number;
  speed: number;
  toY?: number;
}

export interface JumpCmd {
  atSec: number;
  height?: number;
  power?: number;
  toX?: number;
  toZ?: number;
}

export interface HorseScenarioSpec {
  spawn: { x: number; z: number; y?: number; headingDeg: number };
  startMounted?: boolean;
  initialSpeed?: number;
  mountCmd?: { atSec: number; urgentRunning?: boolean };
  dismountCmd?: {
    atSec: number;
    variant?: DismountVariant;
    hasThrottle?: boolean;
    isBraking?: boolean;
  };
  horseVelCmds?: Array<{
    atSec: number;
    untilSec: number;
    vx: number;
    vz: number;
    spurHeld?: boolean;
  }>;
  horseSpaceAtSec?: number;
  horseCrash?: { atSec: number; normalX?: number; normalZ?: number };
  focusHorseOnly?: boolean;
}

export interface HumanRagdollCmd {
  atSec: number;
  vx: number;
  vy: number;
  vz: number;
  hitOffset?: [number, number, number];
}

export type CaseCategory =
  | 'horse_mount'
  | 'horse_action'
  | 'ragdoll_revive'
  | 'flat'
  | 'terraces'
  | 'curbs'
  | 'stairs'
  | 'prosotan'
  | 'special';
export type ReviewStatus = 'unreviewed' | 'needs_fix' | 'good';
export type ReviewCameraMode = 'sideRight' | 'sideLeft' | 'front34' | 'back34' | 'free';

export interface JointLabCaseSpec {
  id: string;
  code: string;
  title: string;
  category: CaseCategory;
  gaitType: 'walk' | 'run' | 'jump' | 'horse' | 'ragdoll';
  obstacleLabel: string;
  description: string;
  defaultDurationSec: number;
  spawn: { x: number; z: number; y?: number; headingDeg: number };
  waypoints: WaypointCmd[];
  stopAtSec?: number;
  jump?: JumpCmd;
  horse?: HorseScenarioSpec;
  humanRagdoll?: HumanRagdollCmd;
}

/**
 * Katalog Lengkap 36 Case di Motion Review Lab (12 Case Kuda, Naik/Turun, & Ragdoll + 24 Case Rintangan):
 */
export const JOINT_LAB_CASES: JointLabCaseSpec[] = [
  // ─────────────────── M. NAIK & TURUN KUDA (BIOMEKANIS + SLOW-MO AUDIT) ───────────────────
  {
    id: 'm01_mount_stand_left',
    code: 'M1',
    title: 'Naik Kuda Diam · Sisi Kiri (Standing Stirrup Mount)',
    category: 'horse_mount',
    gaitType: 'horse',
    obstacleLabel: 'Kaki Kiri di Sanggurdi • Tangan di Pommel+Cantle',
    description:
      'Berdiri samping kiri -> kaki kiri masuk sanggurdi, tangan pegang pommel+cantle -> kaki kanan menolak tanah, badan naik bertumpu di sanggurdi dan kedua tangan -> kaki kanan melintas di atas croup saat tangan kanan pindah ke depan -> duduk.',
    defaultDurationSec: 2.6,
    spawn: { x: -4.05, z: 6.42, y: 0, headingDeg: 15 },
    waypoints: [],
    horse: {
      spawn: { x: -4.0, z: 7.0, y: 0, headingDeg: 90 },
      mountCmd: { atSec: 0.12 },
    },
  },
  {
    id: 'm02_mount_stand_right',
    code: 'M2',
    title: 'Naik Kuda Diam · Sisi Kanan (Simetri Sanggurdi Kanan)',
    category: 'horse_mount',
    gaitType: 'horse',
    obstacleLabel: 'Sisi Kanan • Cermin dari M1',
    description:
      'Verifikasi simetri anatomi 100% saat naik dari sisi kanan kuda: kaki kanan menumpu sanggurdi kanan, tangan kiri pindah dari cantle ke pommel depan sebelum paha kiri melintas.',
    defaultDurationSec: 2.6,
    spawn: { x: -4.05, z: 7.58, y: 0, headingDeg: 165 },
    waypoints: [],
    horse: {
      spawn: { x: -4.0, z: 7.0, y: 0, headingDeg: 90 },
      mountCmd: { atSec: 0.12 },
    },
  },
  {
    id: 'm03_mount_walk_approach',
    code: 'M3',
    title: 'Jalan Menghampiri [E] → Langsung Naik Kuda Diam',
    category: 'horse_mount',
    gaitType: 'horse',
    obstacleLabel: 'Pendekatan Sigap Tanpa Merayap → Stirrup Mount',
    description:
      'Karakter menekan [E] dari jarak ~1.9m: melangkah sigap langsung ke titik sanggurdi tanpa jeda merayap lalu langsung memanjat naik ke pelana.',
    defaultDurationSec: 3.4,
    spawn: { x: -5.4, z: 5.55, y: 0, headingDeg: 45 },
    waypoints: [],
    horse: {
      spawn: { x: -4.0, z: 7.0, y: 0, headingDeg: 90 },
      mountCmd: { atSec: 0.08 },
    },
  },
  {
    id: 'm04_mount_running_vault',
    code: 'M4',
    title: 'Naik Kuda Sambil Lari (Running Two-Hand Vault → Trot)',
    category: 'horse_mount',
    gaitType: 'horse',
    obstacleLabel: 'Lompat Tumpu 2 Lengan → Duduk Dulu → Sanggurdi',
    description:
      'Karakter berlari menyusul kuda yang mulai berjalan -> lompat eksplosif bertumpu kedua lengan melewati croup (tanpa injak sanggurdi dulu!) -> duduk mantap di pelana baru kaki masuk sanggurdi.',
    defaultDurationSec: 2.8,
    spawn: { x: -6.55, z: 6.22, y: 0, headingDeg: 78 },
    waypoints: [{ atSec: 0.0, toX: -2.0, toZ: 6.9, speed: 5.6 }],
    horse: {
      spawn: { x: -5.2, z: 7.0, y: 0, headingDeg: 90 },
      mountCmd: { atSec: 0.10, urgentRunning: true },
      horseVelCmds: [{ atSec: 1.05, untilSec: 2.8, vx: 3.6, vz: 0 }],
    },
  },
  {
    id: 'm05_dismount_rear_vault',
    code: 'M5',
    title: 'Turun Kuda Belakang · Diam (Lewat Belakang Pelana)',
    category: 'horse_mount',
    gaitType: 'horse',
    obstacleLabel: 'Berdiri di Sanggurdi • Lewat Croup • Mendarat Dua Kaki',
    description:
      'Kaki kanan lepas sanggurdi -> badan berdiri di sanggurdi kiri dengan tangan di pelana -> kaki kanan melintas di atas croup -> kaki kiri lepas, badan turun sambil tangan menahan pelana -> mendarat dua kaki dan lutut meredam.',
    defaultDurationSec: 2.5,
    spawn: { x: -4.0, z: 7.0, y: 0, headingDeg: 90 },
    waypoints: [],
    horse: {
      spawn: { x: -4.0, z: 7.0, y: 0, headingDeg: 90 },
      startMounted: true,
      dismountCmd: { atSec: 0.22, variant: 'rear_hop' },
    },
  },
  {
    id: 'm06_dismount_front_slide',
    code: 'M6',
    title: 'Turun Kuda Depan · Diam (Lewat Depan Pelana)',
    category: 'horse_mount',
    gaitType: 'horse',
    obstacleLabel: 'Dorong ke Belakang • Kaki Lewat Punuk • Merosot',
    description:
      'Kedua kaki mendorong bokong ke belakang -> tangan kiri pindah ke belakang lalu badan condong ke belakang -> paha kanan naik sambil tangan kanan terangkat, betis diangkat sampai telapak melewati punuk kuda -> badan berputar ke kiri dan langsung merosot ke tanah.',
    defaultDurationSec: 2.5,
    spawn: { x: -4.0, z: 7.0, y: 0, headingDeg: 90 },
    waypoints: [],
    horse: {
      spawn: { x: -4.0, z: 7.0, y: 0, headingDeg: 90 },
      startMounted: true,
      dismountCmd: { atSec: 0.22, variant: 'front_slide' },
    },
  },
  {
    id: 'm07_dismount_canter_moving',
    code: 'M7',
    title: 'Turun Kuda Sambil Canter (1.0× Inersia Murni → Lari)',
    category: 'horse_mount',
    gaitType: 'horse',
    obstacleLabel: 'Canter 6.6 m/s • 0.00 m/s Boost • Mendarat Lari',
    description:
      'Kuda berlari Canter 6.6 m/s -> karakter turun front_slide mewarisi tepat 1.0× inersia kuda (0.00 m/s momentum tambahan) lalu mendarat dengan langkah kaki berlari.',
    defaultDurationSec: 3.2,
    spawn: { x: -11.0, z: -17.5, y: 0, headingDeg: 90 },
    waypoints: [],
    horse: {
      spawn: { x: -11.0, z: -17.5, y: 0, headingDeg: 90 },
      startMounted: true,
      initialSpeed: 6.6,
      horseVelCmds: [{ atSec: 0.0, untilSec: 0.55, vx: 6.6, vz: 0 }],
      dismountCmd: { atSec: 0.52, variant: 'front_slide', hasThrottle: true, isBraking: false },
    },
  },

  // ─────────────────── H. AKSI KUDA, GALLOP RAGDOLL, & BANGUN KUDA 5-FASE ───────────────────
  {
    id: 'h01_gallop_dismount_ragdoll',
    code: 'H1',
    title: 'Turun Kuda Gallop Kencang → Ragdoll Terseret → Bangun',
    category: 'horse_action',
    gaitType: 'ragdoll',
    obstacleLabel: 'Gallop 11.2 m/s → Ragdoll Touchdown → Get-Up',
    description:
      'Turun nekat saat Gallop 11.2 m/s: menyelesaikan ayunan front_slide di udara lalu begitu sepatu menyentuh tanah langsung tersandung Ragdoll fisika murni 1.0× dan bangun biomekanis.',
    defaultDurationSec: 5.8,
    spawn: { x: -16.0, z: -17.5, y: 0, headingDeg: 90 },
    waypoints: [],
    horse: {
      spawn: { x: -16.0, z: -17.5, y: 0, headingDeg: 90 },
      startMounted: true,
      initialSpeed: 11.2,
      horseVelCmds: [{ atSec: 0.0, untilSec: 0.45, vx: 11.2, vz: 0, spurHeld: true }],
      dismountCmd: { atSec: 0.42, variant: 'front_slide', hasThrottle: true, isBraking: false },
    },
  },
  {
    id: 'h02_horse_jump_canter',
    code: 'H2',
    title: 'Berkuda Canter → Lompat Responsif (Two-Point Seat)',
    category: 'horse_action',
    gaitType: 'horse',
    obstacleLabel: 'Gather → Hind Push → Airborne Crest Release → Land',
    description:
      'Kuda berlari Canter lalu melompat (Space): penunggang mengangkat pinggul Two-Point Forward Seat + mengulurkan tangan crest-release mengikuti tengkuk kuda.',
    defaultDurationSec: 3.4,
    spawn: { x: -10.5, z: -17.5, y: 0, headingDeg: 90 },
    waypoints: [],
    horse: {
      spawn: { x: -10.5, z: -17.5, y: 0, headingDeg: 90 },
      startMounted: true,
      initialSpeed: 6.8,
      horseVelCmds: [{ atSec: 0.0, untilSec: 3.4, vx: 6.8, vz: 0 }],
      horseSpaceAtSec: 0.55,
    },
  },
  {
    id: 'h03_horse_crash_frontfirst_getup',
    code: 'H3',
    title: 'Ragdoll Kuda 14-Partikel → Bangun 5-Fase Front-First',
    category: 'horse_action',
    gaitType: 'ragdoll',
    obstacleLabel: 'Crash Gallop → Sternum Roll → Dada Naik Dulu → Berdiri',
    description:
      'Kuda Gallop jatuh Ragdoll 14-partikel -> berguling ke sternum -> julur kaki depan FL/FR jauh ke depan -> DADA NAIK DULU (dog-sit +29°) -> dorong pinggul belakang berdiri & kibas kepala!',
    defaultDurationSec: 5.8,
    spawn: { x: -15.0, z: -17.5, y: 0, headingDeg: 90 },
    waypoints: [],
    horse: {
      spawn: { x: -15.0, z: -17.5, y: 0, headingDeg: 90 },
      startMounted: true,
      initialSpeed: 9.6,
      horseVelCmds: [{ atSec: 0.0, untilSec: 0.35, vx: 9.6, vz: 0 }],
      horseCrash: { atSec: 0.35, normalX: -1, normalZ: 0.15 },
      focusHorseOnly: true,
    },
  },

  // ─────────────────── R. RAGDOLL MANUSIA & 4 ENGINE BANGUN BIOMEKANIS (108 VARIASI) ───────────────────
  {
    id: 'r01_human_ragdoll_prone_getup',
    code: 'R1',
    title: 'Ragdoll Manusia Jatuh Tengkurap → Bangun Tumpu Lutut',
    category: 'ragdoll_revive',
    gaitType: 'ragdoll',
    obstacleLabel: 'Pure Ragdoll → Gather Palms → Tabletop Lutut → Stand',
    description:
      'Lari tersandung jatuh tengkurap -> telapak tangan ditarik ke bawah bahu -> dorong dada naik ke lutut (0% plank militer / 0% lutut jangkrik!) -> langkahkan 1 kaki menapak -> berdiri.',
    defaultDurationSec: 4.8,
    spawn: { x: -8.5, z: 7.0, y: 0, headingDeg: 90 },
    waypoints: [{ atSec: 0.0, toX: 2.0, toZ: 7.0, speed: 5.2 }],
    humanRagdoll: { atSec: 0.38, vx: 4.4, vy: 0.8, vz: 0.2, hitOffset: [0, 0.45, 0] },
  },
  {
    id: 'r02_human_ragdoll_supine_getup',
    code: 'R2',
    title: 'Ragdoll Manusia Jatuh Telentang → Bangun Tumpu Siku/Tangan',
    category: 'ragdoll_revive',
    gaitType: 'ragdoll',
    obstacleLabel: 'Pure Ragdoll → Elbow Prop / Technical Stand-Up → Stand',
    description:
      'Jatuh telentang ke belakang -> bangun miring bertumpu siku & telapak tangan di tanah (Technical Stand-Up / Deep Squat Rock-Forward, 0% sit-up tanpa tangan!).',
    defaultDurationSec: 4.8,
    spawn: { x: -5.5, z: 7.0, y: 0, headingDeg: 90 },
    waypoints: [],
    humanRagdoll: { atSec: 0.18, vx: -3.6, vy: 1.1, vz: 0.35, hitOffset: [0.1, 0.55, 0] },
  },

  // ─────────────────── A. LANTAI DATAR (FLAT) ───────────────────
  {
    id: '01_flat_walk',
    code: 'A1',
    title: 'Flat · Jalan Biasa & Berhenti Presisi (550cm)',
    category: 'flat',
    gaitType: 'walk',
    obstacleLabel: 'Lantai Datar (Target 550cm)',
    description: 'Mulai dari berdiri lurus Idle, jalan 1.85 m/s sejauh 550cm, lalu berhenti presisi tanpa jomplang.',
    defaultDurationSec: 4.5,
    spawn: { x: -10.5, z: 7.0, y: 0, headingDeg: 90 },
    waypoints: [{ atSec: 0.2, toX: -5.0, toZ: 7.0, speed: 1.85 }],
  },
  {
    id: '02_flat_run',
    code: 'A2',
    title: 'Flat · Lari Sprint & Berhenti Presisi (1200cm)',
    category: 'flat',
    gaitType: 'run',
    obstacleLabel: 'Lantai Datar (Target 1200cm)',
    description: 'Lari sprint 5.5 m/s sejauh tepat 1200cm (-11.50m → +0.50m), deselerasi mulus, & berhenti sejajar di titik 1200cm.',
    defaultDurationSec: 4.2,
    spawn: { x: -11.5, z: 7.0, y: 0, headingDeg: 90 },
    waypoints: [{ atSec: 0.2, toX: 0.5, toZ: 7.0, speed: 5.5 }],
  },
  {
    id: '03_flat_maneuver',
    code: 'A3',
    title: 'Flat · Manuver Lari Belok S-Curve',
    category: 'flat',
    gaitType: 'run',
    obstacleLabel: 'Lantai Datar Belok Kiri-Kanan',
    description: 'Lari 5.2 m/s bermanuver belok S untuk mengecek kemiringan banking seluruh badan & pijakan belok.',
    defaultDurationSec: 3.8,
    spawn: { x: -10.5, z: 6.0, y: 0, headingDeg: 72 },
    waypoints: [
      { atSec: 0.1, toX: -4.8, toZ: 8.8, speed: 5.2 },
      { atSec: 1.4, toX: 2.0, toZ: 5.4, speed: 5.2 },
    ],
    stopAtSec: 3.2,
  },

  // ─────────────────── B. TERAS PANJANG BERTINGKAT (+0.22 / +0.44 / +0.66m) ───────────────────
  {
    id: '04_terrace_walk_up',
    code: 'B1',
    title: 'Teras Panjang · Jalan NAIK (0 → +0.22 → +0.44 → +0.66m)',
    category: 'terraces',
    gaitType: 'walk',
    obstacleLabel: '3 Teras Panjang (+22cm tiap undak)',
    description: 'Jalan naik melewati 3 platform panjang berturut-turut.',
    defaultDurationSec: 4.8,
    spawn: { x: -8.6, z: 14.5, y: 0, headingDeg: 90 },
    waypoints: [{ atSec: 0.2, toX: -1.0, toZ: 14.5, speed: 1.85 }],
    stopAtSec: 4.2,
  },
  {
    id: '05_terrace_run_up',
    code: 'B2',
    title: 'Teras Panjang · Lari NAIK (0 → +0.66m)',
    category: 'terraces',
    gaitType: 'run',
    obstacleLabel: '3 Teras Panjang (+22cm tiap undak)',
    description: 'Lari 5.0 m/s menaiki deretan platform panjang dari lantai 0m hingga puncak +0.66m.',
    defaultDurationSec: 3.2,
    spawn: { x: -9.3, z: 14.5, y: 0, headingDeg: 90 },
    waypoints: [{ atSec: 0.15, toX: -0.8, toZ: 14.5, speed: 5.0 }],
    stopAtSec: 2.4,
  },
  {
    id: '06_terrace_walk_down',
    code: 'B3',
    title: 'Teras Panjang · Jalan TURUN (+0.66 → +0.44 → +0.22 → 0m)',
    category: 'terraces',
    gaitType: 'walk',
    obstacleLabel: '3 Teras Panjang Turun (-22cm tiap undak)',
    description: 'Jalan menuruni 3 platform panjang; cek ayunan turun kaki depan & tekukan lutut penumpu belakang.',
    defaultDurationSec: 4.8,
    spawn: { x: -1.3, z: 14.5, y: 0.66, headingDeg: -90 },
    waypoints: [{ atSec: 0.2, toX: -8.8, toZ: 14.5, speed: 1.85 }],
    stopAtSec: 4.2,
  },
  {
    id: '07_terrace_run_down',
    code: 'B4',
    title: 'Teras Panjang · Lari TURUN (+0.66 → 0m)',
    category: 'terraces',
    gaitType: 'run',
    obstacleLabel: '3 Teras Panjang Turun (-22cm tiap undak)',
    description: 'Lari menuruni 3 teras bertingkat dari +0.66m kembali ke lantai utama 0m.',
    defaultDurationSec: 3.2,
    spawn: { x: -1.0, z: 14.5, y: 0.66, headingDeg: -90 },
    waypoints: [{ atSec: 0.15, toX: -9.4, toZ: 14.5, speed: 4.9 }],
    stopAtSec: 2.4,
  },

  // ─────────────────── C. PLATFORM KECIL / CURB (+0.36m, +0.28m, +0.18m) ───────────────────
  {
    id: '08_plat36_walk_up_down',
    code: 'C1',
    title: 'Platform +0.36m · Jalan Naik, Lintas, & Turun',
    category: 'curbs',
    gaitType: 'walk',
    obstacleLabel: 'Blok Platform Sedang (+36cm)',
    description: 'Jalan menaiki kotak platform setinggi 36cm, melintas di atasnya, lalu melangkah turun di seberang.',
    defaultDurationSec: 4.2,
    spawn: { x: 3.8, z: 8.3, y: 0, headingDeg: 0 },
    waypoints: [{ atSec: 0.2, toX: 3.8, toZ: 13.4, speed: 1.8 }],
    stopAtSec: 3.6,
  },
  {
    id: '09_plat36_run_up_down',
    code: 'C2',
    title: 'Platform +0.36m · Lari Naik & Turun Cepat',
    category: 'curbs',
    gaitType: 'run',
    obstacleLabel: 'Blok Platform Sedang (+36cm)',
    description: 'Lari 4.9 m/s melintasi blok platform +36cm (step-up tinggi + drop-down cepat).',
    defaultDurationSec: 3.0,
    spawn: { x: 3.8, z: 7.4, y: 0, headingDeg: 0 },
    waypoints: [{ atSec: 0.15, toX: 3.8, toZ: 14.2, speed: 4.9 }],
    stopAtSec: 2.3,
  },
  {
    id: '10_curb28_walk_up_down',
    code: 'C3',
    title: 'Curb Pendek +0.28m · Jalan Naik & Turun',
    category: 'curbs',
    gaitType: 'walk',
    obstacleLabel: 'Balok Curb Pendek (+28cm)',
    description: 'Jalan melewati balok rintangan pendek setinggi 28cm lalu turun kembali.',
    defaultDurationSec: 3.8,
    spawn: { x: -4.5, z: 4.78, y: 0, headingDeg: 104 },
    waypoints: [{ atSec: 0.2, toX: -0.7, toZ: 3.82, speed: 1.8 }],
    stopAtSec: 3.2,
  },
  {
    id: '11_curb18_walk_up_down',
    code: 'C4',
    title: 'Curb Tipis +0.18m · Jalan Naik & Turun',
    category: 'curbs',
    gaitType: 'walk',
    obstacleLabel: 'Undakan Tipis (+18cm)',
    description: 'Jalan melewati undakan rendah 18cm seperti trotoar.',
    defaultDurationSec: 3.6,
    spawn: { x: 1.7, z: 3.68, y: 0, headingDeg: 70 },
    waypoints: [{ atSec: 0.2, toX: 5.1, toZ: 4.92, speed: 1.85 }],
    stopAtSec: 3.0,
  },

  // ─────────────────── D. TANGGA DEK 9 ANAK TANGGA (0 <-> +1.62m) ───────────────────
  {
    id: '12_stairs9_walk_up',
    code: 'D1',
    title: 'Tangga 9-Undak · Jalan NAIK (0 → +1.62m)',
    category: 'stairs',
    gaitType: 'walk',
    obstacleLabel: 'Tangga Dek 9 Anak Tangga (tread 32cm, rise 18cm)',
    description: 'Jalan menaiki 9 anak tangga berundak menuju dek +1.62m.',
    defaultDurationSec: 4.6,
    spawn: { x: 3.7, z: -4.77, y: 0, headingDeg: 90 },
    waypoints: [{ atSec: 0.2, toX: 9.4, toZ: -4.77, speed: 1.75, toY: 1.62 }],
    stopAtSec: 4.0,
  },
  {
    id: '13_stairs9_run_up',
    code: 'D2',
    title: 'Tangga 9-Undak · Lari NAIK (0 → +1.62m)',
    category: 'stairs',
    gaitType: 'run',
    obstacleLabel: 'Tangga Dek 9 Anak Tangga (tread 32cm, rise 18cm)',
    description: 'Sprint menaiki 9 anak tangga menuju dek +1.62m.',
    defaultDurationSec: 3.2,
    spawn: { x: 3.2, z: -4.77, y: 0, headingDeg: 90 },
    waypoints: [{ atSec: 0.15, toX: 9.8, toZ: -4.77, speed: 5.1, toY: 1.62 }],
    stopAtSec: 2.4,
  },
  {
    id: '14_stairs9_walk_down',
    code: 'D3',
    title: 'Tangga 9-Undak · Jalan TURUN (+1.62m → 0m)',
    category: 'stairs',
    gaitType: 'walk',
    obstacleLabel: 'Tangga Dek 9 Anak Tangga Turun',
    description: 'Jalan menuruni 9 anak tangga dari dek +1.62m ke lantai dasar.',
    defaultDurationSec: 4.6,
    spawn: { x: 9.1, z: -4.77, y: 1.62, headingDeg: -90 },
    waypoints: [{ atSec: 0.2, toX: 3.3, toZ: -4.77, speed: 1.72, toY: 0 }],
    stopAtSec: 4.0,
  },
  {
    id: '15_stairs9_run_down',
    code: 'D4',
    title: 'Tangga 9-Undak · Lari TURUN (+1.62m → 0m)',
    category: 'stairs',
    gaitType: 'run',
    obstacleLabel: 'Tangga Dek 9 Anak Tangga Turun',
    description: 'Lari menuruni 9 anak tangga dari +1.62m ke lantai utama 0m.',
    defaultDurationSec: 3.2,
    spawn: { x: 9.5, z: -4.77, y: 1.62, headingDeg: -90 },
    waypoints: [{ atSec: 0.15, toX: 2.7, toZ: -4.77, speed: 4.6, toY: 0 }],
    stopAtSec: 2.4,
  },

  // ─────────────────── E. PROSOTAN / TANJAKAN MULUS HERMITE (0 <-> +1.62m) ───────────────────
  {
    id: '16_prosotan_walk_up',
    code: 'E1',
    title: 'Prosotan Mulus · Jalan NAIK (0 → +1.62m)',
    category: 'prosotan',
    gaitType: 'walk',
    obstacleLabel: 'Tanjakan Mulus Hermite (panjang 6m, tinggi +1.62m)',
    description: 'Jalan menaiki bidang miring mulus (prosotan) menuju dek +1.62m.',
    defaultDurationSec: 4.8,
    spawn: { x: 0.9, z: -2.13, y: 0, headingDeg: 90 },
    waypoints: [{ atSec: 0.2, toX: 9.2, toZ: -2.13, speed: 1.85, toY: 1.62 }],
    stopAtSec: 4.2,
  },
  {
    id: '17_prosotan_run_up',
    code: 'E2',
    title: 'Prosotan Mulus · Lari NAIK (0 → +1.62m)',
    category: 'prosotan',
    gaitType: 'run',
    obstacleLabel: 'Tanjakan Mulus Hermite (+1.62m)',
    description: 'Lari penuh 5.3 m/s menaiki bidang prosotan mulus ke atas dek +1.62m.',
    defaultDurationSec: 3.2,
    spawn: { x: 0.5, z: -2.13, y: 0, headingDeg: 90 },
    waypoints: [{ atSec: 0.15, toX: 9.6, toZ: -2.13, speed: 5.3, toY: 1.62 }],
    stopAtSec: 2.4,
  },
  {
    id: '18_prosotan_walk_down',
    code: 'E3',
    title: 'Prosotan Mulus · Jalan TURUN (+1.62m → 0m)',
    category: 'prosotan',
    gaitType: 'walk',
    obstacleLabel: 'Turunan Mulus Hermite (+1.62m → 0m)',
    description: 'Jalan menuruni prosotan mulus dengan telapak mengikuti kemiringan lereng.',
    defaultDurationSec: 4.8,
    spawn: { x: 9.1, z: -2.13, y: 1.62, headingDeg: -90 },
    waypoints: [{ atSec: 0.2, toX: 0.7, toZ: -2.13, speed: 1.85, toY: 0 }],
    stopAtSec: 4.2,
  },
  {
    id: '19_prosotan_run_down',
    code: 'E4',
    title: 'Prosotan Mulus · Lari TURUN (+1.62m → 0m)',
    category: 'prosotan',
    gaitType: 'run',
    obstacleLabel: 'Turunan Mulus Hermite (+1.62m → 0m)',
    description: 'Lari menuruni prosotan mulus dari dek +1.62m ke lantai utama.',
    defaultDurationSec: 3.2,
    spawn: { x: 9.5, z: -2.13, y: 1.62, headingDeg: -90 },
    waypoints: [{ atSec: 0.15, toX: 0.3, toZ: -2.13, speed: 5.3, toY: 0 }],
    stopAtSec: 2.4,
  },

  // ─────────────────── F. JEMBATAN, BATU, LOMPAT, & TERJUN ───────────────────
  {
    id: '20_bridge4_walk_over',
    code: 'F1',
    title: 'Jembatan Tangga 4-Undak · Jalan Naik & Turun (+0.72m)',
    category: 'special',
    gaitType: 'walk',
    obstacleLabel: 'Jembatan 4 Tangga Naik → Dek +0.72m → 4 Tangga Turun',
    description: 'Jalan naik 4 anak tangga, melintas dek jembatan +0.72m, lalu langsung turun 4 anak tangga.',
    defaultDurationSec: 5.0,
    spawn: { x: 2.35, z: -9.2, y: 0, headingDeg: -90 },
    waypoints: [{ atSec: 0.2, toX: -4.65, toZ: -9.2, speed: 1.8 }],
    stopAtSec: 4.4,
  },
  {
    id: '21_bridge4_run_over',
    code: 'F2',
    title: 'Jembatan Tangga 4-Undak · Lari Naik & Turun (+0.72m)',
    category: 'special',
    gaitType: 'run',
    obstacleLabel: 'Jembatan 4 Tangga Naik → Dek +0.72m → 4 Tangga Turun',
    description: 'Lari penuh melintasi jembatan 4 anak tangga naik dan turun di sisi seberang.',
    defaultDurationSec: 3.2,
    spawn: { x: 2.75, z: -9.2, y: 0, headingDeg: -90 },
    waypoints: [{ atSec: 0.15, toX: -4.85, toZ: -9.2, speed: 4.9 }],
    stopAtSec: 2.5,
  },
  {
    id: '22_boulders_walk',
    code: 'F3',
    title: 'Jalur Batu Organik · Jalan Naik Batu (+0.22 → +0.72m)',
    category: 'special',
    gaitType: 'walk',
    obstacleLabel: 'Stepping Stones / Kubah Batu',
    description: 'Jalan meniti punggung batu organik tidak rata dari lantai ke puncak batu +0.72m.',
    defaultDurationSec: 4.2,
    spawn: { x: -2.5, z: -1.8, y: 0, headingDeg: -98 },
    waypoints: [
      { atSec: 0.2, toX: -5.6, toZ: -2.35, speed: 1.75 },
      { atSec: 1.9, toX: -7.6, toZ: -1.9, speed: 1.7 },
    ],
    stopAtSec: 3.6,
  },
  {
    id: '23_jump_platform',
    code: 'F4',
    title: 'Lompat Naik Platform (+0.44m)',
    category: 'special',
    gaitType: 'jump',
    obstacleLabel: 'Lompat Atletis ke Atas Platform +0.44m',
    description: 'Ancang-ancang lari lalu melompat atletis mendarat di atas platform teras +0.44m.',
    defaultDurationSec: 3.2,
    spawn: { x: -4.0, z: 10.6, y: 0, headingDeg: 0 },
    waypoints: [{ atSec: 0.1, toX: -4.0, toZ: 15.2, speed: 4.8, toY: 0.44 }],
    jump: { atSec: 0.5, height: 0.56, power: 1.0, toX: -4.0, toZ: 13.7 },
    stopAtSec: 2.4,
  },
  {
    id: '24_ledge_drop_roll',
    code: 'F5',
    title: 'Terjun Bibir Dek +1.62m → Mendarat / Roll',
    category: 'special',
    gaitType: 'jump',
    obstacleLabel: 'Drop Terjun Dek +1.62m → 0m',
    description: 'Lari melewati tepi dek +1.62m, jatuh balistik, meredam pendaratan/roll, dan lanjut berdiri.',
    defaultDurationSec: 3.6,
    spawn: { x: 8.6, z: -3.45, y: 1.62, headingDeg: 90 },
    waypoints: [{ atSec: 0.1, toX: 15.4, toZ: -3.45, speed: 5.0, toY: 0 }],
    stopAtSec: 3.0,
  },
];

export interface LiveJointTelemetry {
  speed: number;
  gaitLabel: string;
  actionState: ActionState;
  groundY: number;
  pelvisY: number;
  headingDeg: number;
  torsoPitchDeg: number;
  torsoRollDeg: number;
  torsoTwistDeg: number;
  kneeLDeg: number;
  kneeRDeg: number;
  elbowLDeg: number;
  elbowRDeg: number;
  leftStance: boolean;
  rightStance: boolean;
}

export interface CaseReviewNote {
  status: ReviewStatus;
  note: string;
  customDurationSec?: number;
}

export interface IndicatorFlags {
  showJointDots: boolean;
  showDirectionArrows: boolean;
  showMotionTrails: boolean;
  showFootTargets: boolean;
}

interface PersistedMotionReviewState {
  version: 2;
  selectedCaseId: string;
  currentTimeSec: number;
  playbackRate: number;
  loop: boolean;
  cameraMode: ReviewCameraMode;
  cameraDist: number;
  indicators: IndicatorFlags;
  reviews: Record<string, CaseReviewNote>;
}

const STORAGE_KEY = 'rigmo.max.motionReview.v3';
const LEGACY_STORAGE_KEY = 'rigmo.max.motionReview.v2';
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _eul = new THREE.Euler();
const _up = new THREE.Vector3(0, 1, 0);

function hashCaseSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

function calcJointBendDeg(a: THREE.Vector3, mid: THREE.Vector3, b: THREE.Vector3): number {
  _v1.subVectors(a, mid).normalize();
  _v2.subVectors(b, mid).normalize();
  const d = clamp(_v1.dot(_v2), -1, 1);
  return Math.round((180 - Math.acos(d) * RAD) * 10) / 10;
}

export class JointLabStore {
  selectedCaseId = JOINT_LAB_CASES[0].id;
  currentTimeSec = 0;
  playing = true;
  loop = true;
  /** Default langsung siap slow-mo 0.20x untuk audit detail sendi; tersimpan penuh di localStorage! */
  playbackRate = 0.2;

  cameraMode: ReviewCameraMode = 'back34';
  cameraDist = 3.5;

  indicators: IndicatorFlags = {
    showJointDots: true,
    showDirectionArrows: true,
    showMotionTrails: true,
    showFootTargets: true,
  };

  reviews: Record<string, CaseReviewNote> = {};

  /** Instance Simulasi Real-Time Langsung (Manusia + Kuda + Pengendali Naik/Turun Kuda) */
  loco!: Locomotion;
  rig!: Rig;
  actions!: ActionMachine;
  horseLoco!: HorseLocomotion;
  mountCtrl!: HorseMountController;
  subTickAlpha = 1;
  private simHorseModel = new HorseModel();
  readonly renderPose: WorldPose = createWorldPose();

  /** Riwayat jejak sendi 0.5 detik terakhir untuk visualisasi sinkronisasi ayunan tangan vs kaki */
  trailHistory: Array<{
    t: number;
    pelvis: THREE.Vector3;
    lAnkle: THREE.Vector3;
    rAnkle: THREE.Vector3;
    lHand: THREE.Vector3;
    rHand: THREE.Vector3;
  }> = [];

  private simTick = -1;
  private activeSimTerrain: Terrain | null = null;
  private activeSimCaseId = '';
  private fallbackTerrain: Terrain | null = null;
  private lastWallNow = 0;
  private saveTimer: number | null = null;
  private listeners = new Set<() => void>();
  private revision = 0;

  constructor() {
    this.loadFromStorage();
    this.ensureSimSynced(this.getTerrain());
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => this.flushSave());
    }
  }

  getTerrain(terrain?: Terrain): Terrain {
    if (terrain && terrain.prims.length > 10) return terrain;
    if (!this.fallbackTerrain) this.fallbackTerrain = buildDemoTerrain();
    return this.fallbackTerrain;
  }

  get allSpecs(): JointLabCaseSpec[] {
    return JOINT_LAB_CASES;
  }

  get currentSpec(): JointLabCaseSpec {
    return JOINT_LAB_CASES.find((c) => c.id === this.selectedCaseId) ?? JOINT_LAB_CASES[0];
  }

  get durationSec(): number {
    return this.reviews[this.selectedCaseId]?.customDurationSec ?? this.currentSpec.defaultDurationSec;
  }

  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };

  getSnapshotKey(): string {
    // Kuantisasi waktu ke seperseratus detik untuk re-render UI ringan bebas lag
    return `${this.revision}|${this.selectedCaseId}|${Math.floor(this.currentTimeSec * 60)}|${this.playing}|${
      this.playbackRate
    }|${this.loop}|${this.cameraMode}|${this.cameraDist.toFixed(1)}`;
  }

  private emit(persist = false) {
    this.revision++;
    if (persist) this.scheduleSave();
    for (const cb of this.listeners) cb();
  }

  private loadFromStorage() {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacyRaw) {
          const lp = JSON.parse(legacyRaw) as Partial<PersistedMotionReviewState>;
          if (lp.reviews && typeof lp.reviews === 'object') {
            this.reviews = lp.reviews;
          }
        }
        return;
      }
      const p = JSON.parse(raw) as Partial<PersistedMotionReviewState>;
      if (p.selectedCaseId && JOINT_LAB_CASES.some((c) => c.id === p.selectedCaseId)) {
        this.selectedCaseId = p.selectedCaseId;
      }
      if (typeof p.currentTimeSec === 'number' && Number.isFinite(p.currentTimeSec)) {
        this.currentTimeSec = Math.max(0, p.currentTimeSec);
      }
      if (typeof p.playbackRate === 'number' && p.playbackRate >= 0.02 && p.playbackRate <= 2.0) {
        this.playbackRate = p.playbackRate;
      }
      if (typeof p.loop === 'boolean') this.loop = p.loop;
      if (
        p.cameraMode === 'sideRight' ||
        p.cameraMode === 'sideLeft' ||
        p.cameraMode === 'front34' ||
        p.cameraMode === 'back34' ||
        p.cameraMode === 'free'
      ) {
        this.cameraMode = p.cameraMode;
      }
      if (typeof p.cameraDist === 'number' && p.cameraDist >= 1.4 && p.cameraDist <= 12) {
        this.cameraDist = p.cameraDist;
      }
      if (p.indicators && typeof p.indicators === 'object') {
        this.indicators = { ...this.indicators, ...p.indicators };
      }
      if (p.reviews && typeof p.reviews === 'object') {
        this.reviews = p.reviews;
      }
    } catch {
      // Abaikan bila kosong/korup
    }
  }

  private scheduleSave() {
    if (typeof window === 'undefined') return;
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.flushSave(), 180);
  }

  flushSave() {
    if (this.saveTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    try {
      if (typeof localStorage === 'undefined') return;
      const payload: PersistedMotionReviewState = {
        version: 2,
        selectedCaseId: this.selectedCaseId,
        currentTimeSec: +this.currentTimeSec.toFixed(3),
        playbackRate: this.playbackRate,
        loop: this.loop,
        cameraMode: this.cameraMode,
        cameraDist: this.cameraDist,
        indicators: this.indicators,
        reviews: this.reviews,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Abaikan
    }
  }

  /* ═══════════════════ MESIN SIMULASI DETERMINISTIK REAL-TIME + INSTANT SEEK ═══════════════════ */

  private resetSimulationAtZero(terrain: Terrain, spec: JointLabCaseSpec) {
    mountAnomalyLog.resetCooldowns();
    const restoreRandom = Math.random;
    Math.random = mulberry32(hashCaseSeed(spec.id));
    try {
      this.activeSimTerrain = terrain;
      this.activeSimCaseId = spec.id;
      this.loco = new Locomotion(terrain);
      this.loco.reset(spec.spawn.x, spec.spawn.z, spec.spawn.headingDeg * DEG, spec.spawn.y);
      this.rig = new Rig(this.loco);
      this.rig.update(1, 0);
      this.actions = new ActionMachine(this.loco, this.rig);

      this.horseLoco = new HorseLocomotion(terrain);
      this.horseLoco.autonomousRoam = false;
      this.mountCtrl = new HorseMountController();

      if (spec.horse) {
        const hs = spec.horse.spawn;
        const hRad = hs.headingDeg * DEG;
        this.horseLoco.reset(hs.x, hs.z, hRad, hs.y ?? 0);
        this.horseLoco.autonomousRoam = false;
        if (spec.horse.initialSpeed && spec.horse.initialSpeed > 0) {
          const vx0 = Math.sin(hRad) * spec.horse.initialSpeed;
          const vz0 = Math.cos(hRad) * spec.horse.initialSpeed;
          this.horseLoco.vx = vx0;
          this.horseLoco.vz = vz0;
          this.horseLoco.speed = spec.horse.initialSpeed;
          this.horseLoco.setVelocityCommand(vx0, vz0);
          this.horseLoco.step(FIXED_DT);
          this.horseLoco.x = hs.x;
          this.horseLoco.z = hs.z;
          this.horseLoco.prevSnap.x = hs.x;
          this.horseLoco.prevSnap.z = hs.z;
          this.horseLoco.curSnap.x = hs.x;
          this.horseLoco.curSnap.z = hs.z;
        }
        this.horseLoco.applyToModel(this.simHorseModel, 1);
        if (spec.horse.startMounted) {
          this.mountCtrl.setMountedImmediate(
            this.loco,
            this.rig,
            this.actions,
            this.horseLoco,
            this.simHorseModel
          );
        }
      }

      const initPose = this.mountCtrl.isActive ? this.mountCtrl.curRiderPose : this.actions.curWorldPose;
      copyWorldPose(this.renderPose, initPose);
      this.subTickAlpha = 1;
      this.simTick = 0;
      this.trailHistory = [
        {
          t: 0,
          pelvis: initPose.pelvis.clone(),
          lAnkle: initPose.ankle[0].clone(),
          rAnkle: initPose.ankle[1].clone(),
          lHand: initPose.hand[0].clone(),
          rHand: initPose.hand[1].clone(),
        },
      ];
    } finally {
      Math.random = restoreRandom;
    }
  }

  private stepOneTick(spec: JointLabCaseSpec, tickIdx: number) {
    const restoreRandom = Math.random;
    Math.random = mulberry32((hashCaseSeed(spec.id) ^ Math.imul(tickIdx + 1, 2654435761)) >>> 0);
    try {
      const tBefore = tickIdx * FIXED_DT;
      const tAfter = (tickIdx + 1) * FIXED_DT;

      for (const wp of spec.waypoints) {
        if (wp.atSec >= tBefore - 1e-6 && wp.atSec < tAfter - 1e-6) {
          this.loco.moveTo(wp.toX, wp.toZ, wp.speed, wp.speed >= 2.5, wp.toY);
        }
      }
      if (spec.stopAtSec !== undefined && spec.stopAtSec >= tBefore - 1e-6 && spec.stopAtSec < tAfter - 1e-6) {
        this.loco.stopCommand();
      }
      if (spec.jump && spec.jump.atSec >= tBefore - 1e-6 && spec.jump.atSec < tAfter - 1e-6) {
        this.actions.triggerJump({
          height: spec.jump.height,
          power: spec.jump.power ?? 0.95,
          toX: spec.jump.toX,
          toZ: spec.jump.toZ,
        });
      }
      if (
        spec.humanRagdoll &&
        spec.humanRagdoll.atSec >= tBefore - 1e-6 &&
        spec.humanRagdoll.atSec < tAfter - 1e-6
      ) {
        const rc = spec.humanRagdoll;
        const p = this.actions.curWorldPose.pelvis;
        this.actions.applyImpact({
          vx: rc.vx,
          vy: rc.vy,
          vz: rc.vz,
          hitPoint: rc.hitOffset ? [p.x + rc.hitOffset[0], p.y + rc.hitOffset[1], p.z + rc.hitOffset[2]] : undefined,
          forceRagdoll: true,
        });
      }

      if (spec.horse) {
        const hs = spec.horse;
        if (hs.horseVelCmds) {
          let activeSpur = false;
          for (const vc of hs.horseVelCmds) {
            if (tBefore >= vc.atSec - 1e-6 && tBefore < vc.untilSec - 1e-6) {
              if (!this.mountCtrl.isHorseControlLocked) {
                this.horseLoco.setVelocityCommand(vc.vx, vc.vz);
              }
              if (vc.spurHeld) activeSpur = true;
            }
          }
          this.mountCtrl.setSpurState(activeSpur);
        }

        if (hs.mountCmd && hs.mountCmd.atSec >= tBefore - 1e-6 && hs.mountCmd.atSec < tAfter - 1e-6) {
          this.horseLoco.applyToModel(this.simHorseModel, 1);
          this.mountCtrl.tryMount(
            this.loco,
            this.actions,
            this.horseLoco,
            this.simHorseModel,
            !!hs.mountCmd.urgentRunning
          );
        }

        if (hs.dismountCmd && hs.dismountCmd.atSec >= tBefore - 1e-6 && hs.dismountCmd.atSec < tAfter - 1e-6) {
          if (hs.dismountCmd.variant) {
            this.mountCtrl.forceNextDismountVariant = hs.dismountCmd.variant;
          }
          this.mountCtrl.tryDismount(
            this.horseLoco,
            this.activeSimTerrain!,
            !!hs.dismountCmd.hasThrottle,
            !!hs.dismountCmd.isBraking
          );
        }

        if (
          hs.horseSpaceAtSec !== undefined &&
          hs.horseSpaceAtSec >= tBefore - 1e-6 &&
          hs.horseSpaceAtSec < tAfter - 1e-6
        ) {
          this.horseLoco.triggerSpaceAction();
        }

        if (hs.horseCrash && hs.horseCrash.atSec >= tBefore - 1e-6 && hs.horseCrash.atSec < tAfter - 1e-6) {
          this.horseLoco.triggerRagdoll(hs.horseCrash.normalX ?? 0, hs.horseCrash.normalZ ?? 0);
        }

        this.horseLoco.step(FIXED_DT);

        if (this.horseLoco.justEnteredRagdoll) {
          this.horseLoco.justEnteredRagdoll = false;
          if (this.mountCtrl.isActive) {
            const p = this.mountCtrl.curRiderPose;
            const rGround = this.activeSimTerrain!.heightAt(p.pelvis.x, p.pelvis.z, this.horseLoco.groundY);
            this.mountCtrl.forceUnmounted(this.horseLoco);
            this.loco.handoffFromExternal({
              x: p.pelvis.x,
              z: p.pelvis.z,
              y: rGround,
              vx: this.horseLoco.ragdollCrashPreVx,
              vz: this.horseLoco.ragdollCrashPreVz,
              heading: this.horseLoco.heading,
              leftAnkle: { x: p.ankle[0].x, z: p.ankle[0].z },
              rightAnkle: { x: p.ankle[1].x, z: p.ankle[1].z },
            });
            this.actions.state = 'grounded';
            copyWorldPose(this.actions.curWorldPose, p);
            copyWorldPose(this.actions.prevWorldPose, p);
            writeWorldPoseToRig(p, this.loco, this.rig);
            this.actions.applyImpact({ vx: 0, vy: 0, vz: 0, forceRagdoll: true });
          }
        }

        if (this.mountCtrl.isActive) {
          this.horseLoco.applyToModel(this.simHorseModel, 1);
          this.mountCtrl.step(
            FIXED_DT,
            this.loco,
            this.rig,
            this.actions,
            this.horseLoco,
            this.simHorseModel,
            this.horseLoco.heading + Math.PI,
            { source: spec.code, simTimeSec: tAfter }
          );
        } else {
          this.actions.step(FIXED_DT, undefined, tAfter);
          if (this.mountCtrl.isApproaching) {
            this.horseLoco.applyToModel(this.simHorseModel, 1);
            const started = this.mountCtrl.stepApproach(
              FIXED_DT,
              this.loco,
              this.actions,
              this.horseLoco,
              this.simHorseModel,
              this.activeSimTerrain!,
              { source: spec.code, simTimeSec: tAfter }
            );
            if (started && this.mountCtrl.isActive) {
              this.mountCtrl.step(
                FIXED_DT,
                this.loco,
                this.rig,
                this.actions,
                this.horseLoco,
                this.simHorseModel,
                this.horseLoco.heading + Math.PI,
                { source: spec.code, simTimeSec: tAfter }
              );
            }
          }
        }
      } else {
        this.actions.step(FIXED_DT, undefined, tAfter);
      }

      this.simTick = tickIdx + 1;

      // Simpan titik trail setiap 2 tick (60Hz) maksimal jendela 0.55 detik terakhir
      if (this.simTick % 2 === 0) {
        const wp = this.mountCtrl.isActive ? this.mountCtrl.curRiderPose : this.actions.curWorldPose;
        this.trailHistory.push({
          t: tAfter,
          pelvis: wp.pelvis.clone(),
          lAnkle: wp.ankle[0].clone(),
          rAnkle: wp.ankle[1].clone(),
          lHand: wp.hand[0].clone(),
          rHand: wp.hand[1].clone(),
        });
        const cutoff = tAfter - 0.55;
        while (this.trailHistory.length > 2 && this.trailHistory[0].t < cutoff) {
          this.trailHistory.shift();
        }
      }
    } finally {
      Math.random = restoreRandom;
    }
  }

  /**
   * Sinkronkan `loco + rig + actions (+ horseLoco + mountCtrl)` tepat ke `this.currentTimeSec` beserta interpolasi sub-tick `renderPose`.
   * Bila `currentTimeSec` mundur (user drag seek bar ke kiri), otomatis fast-forward deterministik 100% bit-exact dari `0`!
   */
  ensureSimSynced(terrain?: Terrain) {
    const ter = this.getTerrain(terrain);
    const spec = this.currentSpec;
    const clampedTime = clamp(this.currentTimeSec, 0, this.durationSec);
    this.currentTimeSec = clampedTime;

    const targetCeilTick = Math.ceil(clampedTime / FIXED_DT);

    if (
      this.activeSimTerrain !== ter ||
      this.activeSimCaseId !== spec.id ||
      this.simTick < 0 ||
      targetCeilTick < this.simTick
    ) {
      this.resetSimulationAtZero(ter, spec);
    }

    while (this.simTick < targetCeilTick) {
      this.stepOneTick(spec, this.simTick);
    }

    if (targetCeilTick === 0) {
      this.subTickAlpha = 1;
      copyWorldPose(
        this.renderPose,
        this.mountCtrl.isActive ? this.mountCtrl.curRiderPose : this.actions.curWorldPose
      );
    } else {
      const prevTime = (targetCeilTick - 1) * FIXED_DT;
      const alpha = clamp((clampedTime - prevTime) / FIXED_DT, 0, 1);
      this.subTickAlpha = alpha;
      if (this.mountCtrl.isActive) {
        blendWorldPoses(this.mountCtrl.prevRiderPose, this.mountCtrl.curRiderPose, alpha, this.renderPose);
      } else {
        blendWorldPoses(this.actions.prevWorldPose, this.actions.curWorldPose, alpha, this.renderPose);
      }
    }
  }

  /* ═══════════════════ KONTROL USER (CASE, PLAYBACK, SLOW-MO, SEEK, REVIEW) ═══════════════════ */

  selectCase(caseId: string, terrain?: Terrain) {
    if (!JOINT_LAB_CASES.some((c) => c.id === caseId)) return;
    this.selectedCaseId = caseId;
    this.currentTimeSec = 0;
    this.playing = true;
    this.lastWallNow = performance.now();
    this.resetSimulationAtZero(this.getTerrain(terrain), this.currentSpec);
    this.emit(true);
  }

  restartCase(terrain?: Terrain) {
    this.currentTimeSec = 0;
    this.playing = true;
    this.lastWallNow = performance.now();
    this.resetSimulationAtZero(this.getTerrain(terrain), this.currentSpec);
    this.emit(true);
  }

  seekToTime(sec: number, terrain?: Terrain) {
    this.currentTimeSec = clamp(sec, 0, this.durationSec);
    this.ensureSimSynced(terrain);
    this.emit(true);
  }

  stepTime(deltaSec: number, terrain?: Terrain) {
    this.playing = false;
    this.seekToTime(this.currentTimeSec + deltaSec, terrain);
  }

  togglePlay(terrain?: Terrain) {
    if (!this.playing && this.currentTimeSec >= this.durationSec - 0.01) {
      this.currentTimeSec = 0;
      this.resetSimulationAtZero(this.getTerrain(terrain), this.currentSpec);
    }
    this.playing = !this.playing;
    this.lastWallNow = performance.now();
    this.emit(false);
  }

  setPlaying(p: boolean) {
    if (this.playing === p) return;
    this.playing = p;
    this.lastWallNow = performance.now();
    this.emit(false);
  }

  setPlaybackRate(rate: number) {
    this.playbackRate = clamp(Math.round(rate * 100) / 100, 0.02, 2.0);
    this.emit(true);
  }

  setLoop(loop: boolean) {
    this.loop = loop;
    this.emit(true);
  }

  setCameraMode(mode: ReviewCameraMode) {
    this.cameraMode = mode;
    this.emit(true);
  }

  setCameraDist(dist: number) {
    this.cameraDist = clamp(dist, 1.5, 10.0);
    this.emit(true);
  }

  setIndicators(patch: Partial<IndicatorFlags>) {
    this.indicators = { ...this.indicators, ...patch };
    this.emit(true);
  }

  extendDurationSec(deltaSec: number) {
    const prev = this.reviews[this.selectedCaseId] ?? { status: 'unreviewed', note: '' };
    const nextDur = clamp(+(this.durationSec + deltaSec).toFixed(1), 1.0, 30.0);
    this.reviews[this.selectedCaseId] = { ...prev, customDurationSec: nextDur };
    if (this.currentTimeSec > nextDur) this.currentTimeSec = nextDur;
    this.emit(true);
  }

  setDurationSec(sec: number) {
    const prev = this.reviews[this.selectedCaseId] ?? { status: 'unreviewed', note: '' };
    const nextDur = clamp(+sec.toFixed(1), 1.0, 30.0);
    this.reviews[this.selectedCaseId] = { ...prev, customDurationSec: nextDur };
    if (this.currentTimeSec > nextDur) this.currentTimeSec = nextDur;
    this.emit(true);
  }

  setReviewStatus(caseId: string, status: ReviewStatus) {
    const prev = this.reviews[caseId] ?? { status: 'unreviewed', note: '' };
    this.reviews[caseId] = { ...prev, status };
    this.emit(true);
  }

  setReviewNote(caseId: string, note: string) {
    const prev = this.reviews[caseId] ?? { status: 'unreviewed', note: '' };
    this.reviews[caseId] = { ...prev, note };
    this.emit(true);
  }

  getCaseReview(caseId: string): CaseReviewNote {
    return this.reviews[caseId] ?? { status: 'unreviewed', note: '' };
  }

  tick(now: number, terrain?: Terrain) {
    if (!this.playing) {
      this.lastWallNow = now;
      this.ensureSimSynced(terrain);
      return;
    }
    const prevNow = this.lastWallNow || now;
    const rawDt = Math.min(0.08, Math.max(0, (now - prevNow) / 1000));
    this.lastWallNow = now;

    const dur = this.durationSec;
    let nextT = this.currentTimeSec + rawDt * this.playbackRate;
    if (nextT >= dur) {
      if (this.loop) {
        nextT = 0;
        this.resetSimulationAtZero(this.getTerrain(terrain), this.currentSpec);
      } else {
        nextT = dur;
        this.playing = false;
      }
    }
    this.currentTimeSec = nextT;
    this.ensureSimSynced(terrain);
    this.emit(false);
  }

  getLiveTelemetry(): LiveJointTelemetry {
    const wp = this.renderPose;
    const headingRad = this.loco.heading;
    _q1.setFromAxisAngle(_up, headingRad).invert();
    _q2.copy(_q1).multiply(wp.torsoQ);
    _eul.setFromQuaternion(_q2, 'YXZ');

    const sp = this.mountCtrl?.isActive ? this.horseLoco.speed : this.loco.speed;
    const gaitLabel = this.mountCtrl?.isActive
      ? `${this.mountCtrl.state.toUpperCase()} (${this.horseLoco.gaitLabel.toUpperCase()})`
      : this.actions.state !== 'grounded'
        ? this.actions.state.toUpperCase()
        : sp < 0.08
          ? 'IDLE'
          : sp < 2.65
            ? 'WALK'
            : 'RUN';

    return {
      speed: +sp.toFixed(2),
      gaitLabel,
      actionState: this.actions.state,
      groundY: +wp.groundY.toFixed(2),
      pelvisY: +wp.pelvis.y.toFixed(2),
      headingDeg: Math.round(headingRad * RAD),
      torsoPitchDeg: +(_eul.x * RAD).toFixed(1),
      torsoTwistDeg: +(_eul.y * RAD).toFixed(1),
      torsoRollDeg: +(-_eul.z * RAD).toFixed(1),
      kneeLDeg: calcJointBendDeg(wp.hip[0], wp.knee[0], wp.ankle[0]),
      kneeRDeg: calcJointBendDeg(wp.hip[1], wp.knee[1], wp.ankle[1]),
      elbowLDeg: calcJointBendDeg(wp.shoulder[0], wp.elbow[0], wp.hand[0]),
      elbowRDeg: calcJointBendDeg(wp.shoulder[1], wp.elbow[1], wp.hand[1]),
      leftStance: this.loco.legs[0].mode === 'stance',
      rightStance: this.loco.legs[1].mode === 'stance',
    };
  }
}
