/**
 * horseLocomotion.ts — Sistem Animasi Prosedural Prediktif Kuda (`Walk -> Trot -> Canter/Gallop`,
 *                      `Turn-in-Place`, `Sliding Stop`, `Equine Jump`, `RDR2 Standing Rear-Up`, & `Nav AI`).
 *
 * Hukum Biomekanika Kuda yang Diterapkan:
 *   1. World-Space Hoof Locking: Selama fase `stance`, keempat kuku terkunci 100% di titik tanah dunia (`0.0 mm` selip).
 *   2. Predictive Raibert Landing: Saat kuku terangkat (`swing`), titik pendaratan diproyeksikan ke masa depan
 *      berdasarkan kecepatan aktual `(vx, vz)`, percepatan perintah, serta kelengkungan belok (`turnRate`),
 *      lalu disampel langsung ke tinggi permukaan `Terrain` (tangga, trotoar, lereng, jalan tanah).
 *   3. Transisi Gait Asli Kuda:
 *      • 4-Beat Walk (`0.15..2.3 m/s`): HL(0.00) -> FL(0.25) -> HR(0.50) -> FR(0.75), duty 0.66
 *      • 2-Beat Diagonal Trot (`2.3..4.7 m/s`): pasangan diagonal (FL+HR) <-> (FR+HL), duty 0.48
 *      • 4-Beat Gallop + Suspension (`4.7..8.8 m/s`): HL(0.00) -> HR(0.14) -> FL(0.46) -> FR(0.60), duty 0.31
 *        lengkap dengan gelombang tulang punggung (*bascule* `bodyPitch`) & ayunan penyeimbang leher-kepala!
 *   4. Antisipasi Belok Kepala-Leher (`Head -> Neck -> Body`) + Kemiringan Sentripetal (`bodyRoll`).
 *   5. `Space` Kontekstual ala RDR2: saat diam -> **Standing Rear-Up** (berdiri 2 kaki belakang & mengais udara);
 *      saat berlari -> **Equine Hurdle Jump** (melompati rintangan dengan *bascule* kaki depan menekuk).
 */
import * as THREE from 'three';
import { HORSE_DIM, type HorseModel } from './horseModel';
import { HorseRagdollSim } from './horseRagdoll';
import { clamp, lerp, smoothstep, wrapAngle } from './mathx';
import type { NavSystem } from './nav';
import type { Terrain } from './terrain';

const RAD2DEG = 180 / Math.PI;
const GRAVITY = 18.5;
/** Tinggi undakan maksimum yang boleh dinaiki kuda (tangga/trotoar <= 0.42m boleh, platform tinggi ditahan!). */
export const MAX_HORSE_STEP_UP = 0.42;

export type HorseGaitLabel = 'idle' | 'graze' | 'back' | 'walk' | 'trot' | 'canter' | 'gallop' | 'rear' | 'jump' | 'ragdoll';

export interface HoofState {
  mode: 'stance' | 'swing';
  /** Posisi dunia kuku saat ini */
  x: number;
  y: number;
  z: number;
  pitchRad: number;
  /** Titik lepas landas saat masuk swing */
  liftX: number;
  liftY: number;
  liftZ: number;
  liftBodyX: number;
  liftBodyZ: number;
  /** Target pendaratan prediktif di permukaan terrain */
  landX: number;
  landY: number;
  landZ: number;
  landBodyX: number;
  landBodyZ: number;
  /** Progres swing [0..1] (dijamin naik monoton 0 -> 1 tanpa pernah loncat/mundur) */
  swingT: number;
  /** Fase siklus tepat saat kuku lepas landas (`stance -> swing`), agar `s` selalu mulai dari 0.000 */
  swingStartPhase: number;
  /** Rentang fase tersisa menuju ketukan mendarat (`legPhase = 0`) */
  swingPhaseSpan: number;
  /** Durasi kuku sudah menapak tanah di siklus ini (mencegah angkat-ganda / double-hop) */
  stanceAge: number;
  /** True bila titik pendaratan sudah dikunci di tanah dan tidak boleh bergeser lagi di udara */
  landLocked: boolean;
  /** Apakah swing ini langkah koreksi saat berhenti / putar di tempat */
  isStepFix: boolean;
  stepFixDur: number;
}

export interface HorseSnapshot {
  x: number;
  z: number;
  groundY: number;
  heading: number;
  barrelY: number;
  bodyPitchDeg: number;
  bodyRollDeg: number;
  spineBendDeg: number;
  neckPitchDeg: number;
  neckYawDeg: number;
  headPitchDeg: number;
  headYawDeg: number;
  headRollDeg: number;
  earPerkDeg: number;
  tailLiftDeg: number;
  tailSwishDeg: number;
  blink: number;
  stirrupSwingRad: number;
  hooves: [
    { x: number; y: number; z: number; pitchRad: number },
    { x: number; y: number; z: number; pitchRad: number },
    { x: number; y: number; z: number; pitchRad: number },
    { x: number; y: number; z: number; pitchRad: number },
  ];
}

function emptySnapshot(): HorseSnapshot {
  return {
    x: 0,
    z: 0,
    groundY: 0,
    heading: 0,
    barrelY: HORSE_DIM.barrelCenterY,
    bodyPitchDeg: 0,
    bodyRollDeg: 0,
    spineBendDeg: 0,
    neckPitchDeg: 32,
    neckYawDeg: 0,
    headPitchDeg: 0,
    headYawDeg: 0,
    headRollDeg: 0,
    earPerkDeg: 8,
    tailLiftDeg: 6,
    tailSwishDeg: 0,
    blink: 0,
    stirrupSwingRad: 0,
    hooves: [
      { x: 0, y: 0, z: 0, pitchRad: 0 },
      { x: 0, y: 0, z: 0, pitchRad: 0 },
      { x: 0, y: 0, z: 0, pitchRad: 0 },
      { x: 0, y: 0, z: 0, pitchRad: 0 },
    ],
  };
}

function copySnapshot(dst: HorseSnapshot, src: HorseSnapshot) {
  dst.x = src.x;
  dst.z = src.z;
  dst.groundY = src.groundY;
  dst.heading = src.heading;
  dst.barrelY = src.barrelY;
  dst.bodyPitchDeg = src.bodyPitchDeg;
  dst.bodyRollDeg = src.bodyRollDeg;
  dst.spineBendDeg = src.spineBendDeg;
  dst.neckPitchDeg = src.neckPitchDeg;
  dst.neckYawDeg = src.neckYawDeg;
  dst.headPitchDeg = src.headPitchDeg;
  dst.headYawDeg = src.headYawDeg;
  dst.headRollDeg = src.headRollDeg;
  dst.earPerkDeg = src.earPerkDeg;
  dst.tailLiftDeg = src.tailLiftDeg;
  dst.tailSwishDeg = src.tailSwishDeg;
  dst.blink = src.blink;
  dst.stirrupSwingRad = src.stirrupSwingRad;
  for (let i = 0; i < 4; i++) {
    dst.hooves[i].x = src.hooves[i].x;
    dst.hooves[i].y = src.hooves[i].y;
    dst.hooves[i].z = src.hooves[i].z;
    dst.hooves[i].pitchRad = src.hooves[i].pitchRad;
  }
}

export function blendHorseSnapshots(a: HorseSnapshot, b: HorseSnapshot, alpha: number, out: HorseSnapshot) {
  const t = clamp(alpha, 0, 1);
  out.x = lerp(a.x, b.x, t);
  out.z = lerp(a.z, b.z, t);
  out.groundY = lerp(a.groundY, b.groundY, t);
  out.heading = a.heading + wrapAngle(b.heading - a.heading) * t;
  out.barrelY = lerp(a.barrelY, b.barrelY, t);
  out.bodyPitchDeg = lerp(a.bodyPitchDeg, b.bodyPitchDeg, t);
  out.bodyRollDeg = lerp(a.bodyRollDeg, b.bodyRollDeg, t);
  out.spineBendDeg = lerp(a.spineBendDeg, b.spineBendDeg, t);
  out.neckPitchDeg = lerp(a.neckPitchDeg, b.neckPitchDeg, t);
  out.neckYawDeg = lerp(a.neckYawDeg, b.neckYawDeg, t);
  out.headPitchDeg = lerp(a.headPitchDeg, b.headPitchDeg, t);
  out.headYawDeg = lerp(a.headYawDeg, b.headYawDeg, t);
  out.headRollDeg = lerp(a.headRollDeg, b.headRollDeg, t);
  out.earPerkDeg = lerp(a.earPerkDeg, b.earPerkDeg, t);
  out.tailLiftDeg = lerp(a.tailLiftDeg, b.tailLiftDeg, t);
  out.tailSwishDeg = lerp(a.tailSwishDeg, b.tailSwishDeg, t);
  out.blink = lerp(a.blink, b.blink, t);
  out.stirrupSwingRad = lerp(a.stirrupSwingRad, b.stirrupSwingRad, t);
  for (let i = 0; i < 4; i++) {
    out.hooves[i].x = lerp(a.hooves[i].x, b.hooves[i].x, t);
    out.hooves[i].y = lerp(a.hooves[i].y, b.hooves[i].y, t);
    out.hooves[i].z = lerp(a.hooves[i].z, b.hooves[i].z, t);
    out.hooves[i].pitchRad = lerp(a.hooves[i].pitchRad, b.hooves[i].pitchRad, t);
  }
}

/* Offset posisi istirahat keempat kuku di koordinat lokal kuda (+X kiri, +Z depan): [FL, FR, HL, HR] */
const REST_LOCAL_X = [
  HORSE_DIM.frontShoulderX,
  -HORSE_DIM.frontShoulderX,
  HORSE_DIM.hindHipX,
  -HORSE_DIM.hindHipX,
] as const;
const REST_LOCAL_Z = [
  HORSE_DIM.frontShoulderZ,
  HORSE_DIM.frontShoulderZ,
  HORSE_DIM.hindHipZ,
  HORSE_DIM.hindHipZ,
] as const;

/**
 * Waktu pendaratan kuku (`strikeTime ∈ [0, 1)`) untuk 4 GAIT ASLI KUDA (`[FL, FR, HL, HR]`):
 *   1. Walk (4-Beat Merata)        : HL(0.00) -> FL(0.25) -> HR(0.50) -> FR(0.75)
 *   2. Trot / Jog (2-Beat Diagonal): Pasangan diagonal (HR+FL @ 0.00) <-> (HL+FR @ 0.50)
 *   3. Canter / Lope (3-Beat Ayun) : Ketuk 1 Luar-Belakang(0.00) -> Ketuk 2 Diagonal(0.23) -> Ketuk 3 Lead-Depan(0.49) -> Melayang
 *   4. Gallop (4-Beat Sprint Cepat): HL(0.00) -> HR(0.12) -> FL(0.44) -> FR(0.57) -> Melayang Penuh
 */
const STRIKE_WALK = [0.25, 0.75, 0.0, 0.5] as const;
const STRIKE_TROT = [0.01, 0.51, 0.50, 0.0] as const;
const STRIKE_CANTER_R = [0.24, 0.49, 0.0, 0.23] as const;
const STRIKE_CANTER_L = [0.49, 0.24, 0.23, 0.0] as const;
const STRIKE_GALLOP_R = [0.44, 0.57, 0.0, 0.12] as const;
const STRIKE_GALLOP_L = [0.57, 0.44, 0.12, 0.0] as const;

export class HorseLocomotion {
  terrain: Terrain;
  nav: NavSystem | null = null;

  /** Posisi & kecepatan pusat kuda di bidang XZ */
  x = 0;
  z = 0;
  groundY = 0;
  heading = 0;
  vx = 0;
  vz = 0;
  speed = 0;
  signedForwardSpeed = 0;
  turnRate = 0;

  /** Kecepatan jalan alami (Walk 4-beat), Trot, & kecepatan Sprint (Gallop 4-beat) */
  walkTrotSpeed = 2.05;
  /** Batas pacu = gallop penuh playtest (engine.ts: 11.5…16.5 m/s). */
  gallopMaxSpeed = 16.5;
  /** Kepala menjulur ke titik dunia (mis. apel di tangan orang) saat diam; null = bebas. */
  reach: { x: number; y: number; z: number } | null = null;
  private reachS = 0;
  private reachLastT = 0;
  private reachYawHold = 0;
  agility = 1.25;
  private wasMovingCycle = false;

  /** Perintah gerak: manual velocity, pathfinding target, atau diam */
  private cmdMode: 'none' | 'velocity' | 'target' = 'none';
  private cmdVx = 0;
  private cmdVz = 0;
  private targetX = 0;
  private targetZ = 0;
  private targetSpeed = 3.8;
  private targetStopRadius = 0.55;
  /** Kecepatan saat melewati titik tujuan (0 = berhenti di sana; >0 = waypoint lintasan, kuda tidak mengerem penuh). */
  private targetExitSpeed = 0;
  private navWaypoints: Array<{ x: number; z: number }> = [];
  private navWpIdx = 0;
  private navReplanTimer = 0;

  /** Mode jelajah mandiri (Autonomous Roaming saat tidak ditunggangi) */
  autonomousRoam = false;
  /** Target seretan Studio bisa berjarak hanya beberapa sentimeter, juga di samping/belakang kuda. */
  preciseTarget = false;
  isMountedOrBusy = false;
  private roamIdleTimer = 2.4;
  private idleStillTimer = 0;

  /** Siklus langkah & aksi spesial Rasional RDR2 (`rear` | `jump_runup` | `jump_windup` | `jump`) */
  phase = 0;
  simTime = 0;
  gaitLabel: HorseGaitLabel = 'idle';

  private specialState:
    | 'none'
    | 'rear'
    | 'jump_runup'
    | 'jump_gather'
    | 'jump_push'
    | 'jump'
    | 'jump_land'
    | 'ragdoll'
    | 'ragdoll_revive' = 'none';
  private specialTimer = 0;
  private airY = 0;
  private airVy = 0;
  private jumpApexY = 0;
  private jumpLaunchVy = 5.4;
  private preJumpSpeed = 5.5;
  private jumpPushProgress = 0;

  /** Simulasi Ragdoll Kuda Fisika Murni 14-Partikel + transisi bangkit berdiri 5-Fase Biomekanis Asli Kuda */
  readonly ragdoll = new HorseRagdollSim();
  private ragdollRestWait = 0;
  private ragReviveStartPos = new THREE.Vector3();
  private ragReviveStartQuat = new THREE.Quaternion();
  private ragReviveStartNeckDir = new THREE.Vector3(0, 1, 0.4);
  private ragReviveStartHeadDir = new THREE.Vector3(0, -0.2, 1);
  private ragReviveStartHooves: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  private ragReviveRollSide = 1;
  private ragReviveHeading = 0;
  private ragReviveRender = {
    bodyPos: new THREE.Vector3(),
    bodyQuat: new THREE.Quaternion(),
    groundY: 0,
    neckDirWorld: new THREE.Vector3(0, 1, 0.4),
    headDirWorld: new THREE.Vector3(0, -0.2, 1),
    midsWorld: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    hoovesWorld: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    useAnatomicalIK: true,
    headRollRad: 0,
    tailLiftRad: 0.25,
  };
  /** Flag 1-tick saat kuda baru saja masuk ragdoll (tabrakan/jatuh) agar `engine.ts` melontarkan penunggang ke ragdoll murni 1.0x! */
  justEnteredRagdoll = false;
  ragdollCrashPreVx = 0;
  ragdollCrashPreVz = 0;
  /** Keadaan masuk mulus saat tolakan lompat (`jump_gather -> jump_push`) & pendaratan (`jump -> jump_land`) agar 0.0mm patah/kedutan! */
  private pushStartFront: Array<{ x: number; y: number; z: number; pitchRad: number }> = [
    { x: 0, y: 0, z: 0, pitchRad: 0 },
    { x: 0, y: 0, z: 0, pitchRad: 0 },
  ];
  private airEntryHooves: Array<{ relLong: number; y: number; pitchRad: number }> = [
    { relLong: 0, y: 0, pitchRad: 0 },
    { relLong: 0, y: 0, pitchRad: 0 },
    { relLong: 0, y: 0, pitchRad: 0 },
    { relLong: 0, y: 0, pitchRad: 0 },
  ];
  private landEntryClearY = 0.16;
  private landEntryVy = -2.4;
  private landEntryPitchDeg = -14.5;
  private landEntryHooves: Array<{ x: number; y: number; z: number; pitchRad: number; landed: boolean }> = [
    { x: 0, y: 0, z: 0, pitchRad: 0, landed: false },
    { x: 0, y: 0, z: 0, pitchRad: 0, landed: false },
    { x: 0, y: 0, z: 0, pitchRad: 0, landed: false },
    { x: 0, y: 0, z: 0, pitchRad: 0, landed: false },
  ];
  /** Timer perlambatan halus singkat (~0.42s total: rem pendaratan kaki depan -> langsung lanjut momentum lari!) */
  private jumpLandDipTimer = 0;

  /** Pemanasan jalan awal 3 detik (0..3.2s): kuda mulai sangat pelan lalu naik perlahan ke kecepatan jalan normal! */
  private walkWarmupTimer = 0;

  /** Bobot transisi 4-gait terhaluskan (`slew-limited`) agar `strikeTime` mulus tanpa pergeseran mendadak! */
  private wTrotS = 0;
  private wCanterS = 0;
  private wGallopS = 0;
  /** Lead kaki depan kiri (`0.0` = Right Lead, `1.0` = Left Lead saat belok kiri pada Canter/Gallop) */
  private leftLeadS = 0;
  /** Impuls dorongan pinggul belakang saat kaki belakang menghentak tanah pada Trot/Gallop */
  private hindKickPulse = 0;

  /** Bobot miring, turun pelana, & runduk leher sesaat ketika penunggang naik/turun kuda */
  private mountRollDegTarget = 0;
  private mountDipMTarget = 0;
  private mountRollDegS = 0;
  private mountDipMS = 0;
  private dismountNeckBowTarget = 0;
  private dismountNeckBowS = 0;

  /** Keadaan terhaluskan untuk animasi sekunder organik (termasuk lengkungan tulang belakang kanan-kiri `spineBendDegS`!) */
  private slopePitchDegS = 0;
  private groundPitchDeg = 0;
  private bodyRollDegS = 0;
  spineBendDegS = 0;
  private neckYawDegS = 0;
  private headYawDegS = 0;
  private brakeSquatS = 0;
  private reinPullBlendS = 0;
  private prevSpeed = 0;
  /** Percepatan Sentripetal Nyata (`m/s²`, positif = gaya sentripetal ke dalam kiri) & redaman momentum lateral kuku */
  private centripetalAccelS = 0;
  private lateralSlipVelS = 0;
  private momentumCollectS = 0;
  /** Percepatan/perlambatan longitudinal terhaluskan untuk reaksi leher/pinggul organik (tidak monoton!) */
  private longAccelS = 0;
  private idleGestureTimer = 4.5;
  /**
   * Persona idle per kuda (deterministik dari id): tanpa ini semua kuda memakai jam `simTime` yang sama sehingga
   * napas, toleh, kibas telinga/ekor, & kedipnya SERENTAK seperti salinan.
   */
  idlePersona = { tOff: 0, rate: 1, lookAmp: 1, lookBias: 0, tailRate: 1, tailAmp: 1, earRate: 1, blinkPeriod: 4.5, tossEvery: 1, rollBias: 0 };
  /** Pasang persona idle dari seed (0..1) — dipanggil sekali saat kuda dibuat. */
  setIdlePersona(seed: number) {
    let x = Math.floor(seed * 4294967295) >>> 0;
    const rnd = () => {
      x = (x + 0x6d2b79f5) >>> 0;
      let t = Math.imul(x ^ (x >>> 15), 1 | x);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    this.idlePersona = {
      tOff: rnd() * 60,
      rate: 0.82 + rnd() * 0.38,
      lookAmp: 0.55 + rnd() * 0.8,
      lookBias: (rnd() - 0.5) * 12,
      tailRate: 0.75 + rnd() * 0.6,
      tailAmp: 0.7 + rnd() * 0.7,
      earRate: 0.7 + rnd() * 0.7,
      blinkPeriod: 3.4 + rnd() * 2.6,
      tossEvery: 0.75 + rnd() * 0.7,
      rollBias: (rnd() - 0.5) * 1.6,
    };
    this.idleGestureTimer = 1.5 + rnd() * 7;
  }
  private idleHeadTossEnv = 0;
  private idleHeadTossSign = 1;

  /** Kontrol Tali Kendali RDR2 (`Ctrl` = Rem Aktif -> Mundur Sangat Pelan; `WASD` murni maju/putar balik!) */
  private reinCtrlHeld = false;
  private reinSteerInput = 0;
  private reinStoppedTimer = 0;
  private wasBrakingFromForward = false;
  private inUTurnLatch = false;
  private uTurnSign: 1 | -1 = 1;
  /** Western Sliding Stop saat klik/tahan `Ctrl` pada kecepatan tinggi (>= 4.2 m/s) -> kuku belakang menyeret tanah + kepulan debu! */
  private slidingStopActive = false;
  /** Drift saat sliding stop: arah luncur terkunci, badan berputar (±1 = kiri/kanan, 0 = lurus). */
  private driftSign = 0;
  private driftDirX = 0;
  private driftDirZ = 0;
  private driftSpeed = 0;
  private driftYaw = 0;
  private driftHeading0 = 0;
  private autoBrakeForDismount = false;
  private slideBrakeIntensityS = 0;
  private normalBrakeIntensityS = 0;

  readonly hooves: [HoofState, HoofState, HoofState, HoofState] = [
    this.makeHoof(),
    this.makeHoof(),
    this.makeHoof(),
    this.makeHoof(),
  ];

  readonly prevSnap: HorseSnapshot = emptySnapshot();
  readonly curSnap: HorseSnapshot = emptySnapshot();
  private renderScratch: HorseSnapshot = emptySnapshot();

  constructor(terrain: Terrain) {
    this.terrain = terrain;
    this.reset(0, 0, 0, 0);
  }

  private makeHoof(): HoofState {
    return {
      mode: 'stance',
      x: 0,
      y: 0,
      z: 0,
      pitchRad: 0,
      liftX: 0,
      liftY: 0,
      liftZ: 0,
      liftBodyX: 0,
      liftBodyZ: 0,
      landX: 0,
      landY: 0,
      landZ: 0,
      landBodyX: 0,
      landBodyZ: 0,
      swingT: 0,
      swingStartPhase: 0,
      swingPhaseSpan: 0.45,
      stanceAge: 0.2,
      landLocked: false,
      isStepFix: false,
      stepFixDur: 0.22,
    };
  }

  /**
   * Mengukur tinggi tanah yang AMAN bagi kuku kuda di `(hx, hz)`:
   * Mencegah bug kuku terangkat/nangkring ke atas platform tinggi (`> refY + 0.42m`) saat badan kuda menempel di samping platform!
   */
  private hoofGroundAt(hx: number, hz: number, refY = this.groundY): number {
    const rawY = this.terrain.heightAt(hx, hz, refY);
    if (rawY <= refY + MAX_HORSE_STEP_UP) return rawY;
    const midY = this.terrain.heightAt((hx + this.x) * 0.5, (hz + this.z) * 0.5, refY);
    if (midY <= refY + MAX_HORSE_STEP_UP) return midY;
    const centerY = this.terrain.heightAt(this.x, this.z, refY);
    return centerY <= refY + MAX_HORSE_STEP_UP ? centerY : refY;
  }

  /**
   * Mendorong kandidat koordinat kuku `(cx, cz)` keluar dari dinding padat (`solids`) MAUPUN sisi vertikal
   * platform tinggi (`BoxPrim` / `RampPrim` > `footY + 0.42m`) agar kaki tidak menembus atau memanjat dinding samping platform!
   */
  private clampHoofXZAgainstObstacles(cx: number, cz: number, footY = this.groundY, r = 0.13) {
    this.terrain.refY = footY;
    const c1 = this.terrain.collideCircle(cx, cz, r);
    const c2 = this.terrain.collideElevatedBoxes(c1.x, c1.z, r, footY, MAX_HORSE_STEP_UP, undefined, 1.55);
    return { x: c2.x, z: c2.z };
  }

  // Saat gallop, pusat badan sewaktu mendarat bisa 6 m di depan posisi
  // sekarang. Ikuti kenaikan bertahap, tetapi jangan panjat sisi tegak ramp.
  private predictedGroundAt(x: number, z: number): number {
    const target = this.terrain.heightAt(x, z, this.groundY);
    if (target <= this.groundY + MAX_HORSE_STEP_UP) return this.groundY;
    const n = Math.ceil(Math.hypot(x - this.x, z - this.z) / 0.6);
    let y = this.groundY;
    for (let i = 1; i <= n; i++) {
      const next = this.terrain.heightAt(lerp(this.x, x, i / n), lerp(this.z, z, i / n), y);
      if (next - y > MAX_HORSE_STEP_UP) return this.groundY;
      y = next;
    }
    return y;
  }

  private restHoofWorld(
    i: number,
    cx = this.x,
    cz = this.z,
    head = this.heading,
    spineBendDeg = this.spineBendDegS,
    refY = this.groundY
  ) {
    const sn = Math.sin(head);
    const cs = Math.cos(head);
    let lx = REST_LOCAL_X[i];
    let lz = REST_LOCAL_Z[i];

    // Ikuti lengkungan tulang belakang (`evalSpineArc` identik dengan `horseModel.ts`) agar titik istirahat kuku
    // selalu tepat di bawah sendi bahu/pinggul yang sedang melengkung saat kuda berbelok!
    const bendRad = clamp(spineBendDeg, -30, 30) * (Math.PI / 180);
    if (Math.abs(bendRad) > 1e-4) {
      const x0 = lx / HORSE_DIM.bodyScaleX;
      const z0 = lz / HORSE_DIM.bodyScaleZ;
      const k = bendRad / 0.76;
      const theta = k * z0;
      const r = 1 / k;
      const xc = r * (1 - Math.cos(theta));
      const zc = r * Math.sin(theta);
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      lx = (xc + x0 * ct) * HORSE_DIM.bodyScaleX;
      lz = (zc - x0 * st) * HORSE_DIM.bodyScaleZ;
    }

    // Konvensi lokal Rigmo: +Z depan = (sin(h), cos(h)), +X kiri = (cos(h), -sin(h))
    const rawWx = cx + lx * cs + lz * sn;
    const rawWz = cz - lx * sn + lz * cs;
    const safe = this.clampHoofXZAgainstObstacles(rawWx, rawWz, refY, 0.11);
    const wy = this.hoofGroundAt(safe.x, safe.z, refY);
    return { x: safe.x, y: wy, z: safe.z };
  }

  reset(x: number, z: number, headingRad: number, yHint?: number) {
    this.x = x;
    this.z = z;
    this.heading = headingRad;
    this.groundY = this.terrain.heightAt(x, z, yHint ?? 0);
    this.vx = 0;
    this.vz = 0;
    this.speed = 0;
    this.signedForwardSpeed = 0;
    this.turnRate = 0;
    this.cmdMode = 'none';
    this.cmdVx = 0;
    this.cmdVz = 0;
    this.navWaypoints = [];
    this.specialState = 'none';
    this.specialTimer = 0;
    this.airY = this.groundY;
    this.airVy = 0;
    this.jumpLaunchVy = 4.6;
    this.preJumpSpeed = 5.5;
    this.jumpLandDipTimer = 0;
    this.idleStillTimer = 0;
    this.slopePitchDegS = 0;
    this.groundPitchDeg = 0;
    this.bodyRollDegS = 0;
    this.spineBendDegS = 0;
    this.neckYawDegS = 0;
    this.headYawDegS = 0;
    this.brakeSquatS = 0;
    this.reinPullBlendS = 0;
    this.prevSpeed = 0;
    this.centripetalAccelS = 0;
    this.lateralSlipVelS = 0;
    this.momentumCollectS = 0;
    this.longAccelS = 0;
    this.idleGestureTimer = 1.5 + ((this.idlePersona.tOff * 7.31) % 7);
    this.idleHeadTossEnv = 0;
    this.reinCtrlHeld = false;
    this.reinSteerInput = 0;
    this.reinStoppedTimer = 0;
    this.wasBrakingFromForward = false;
    this.inUTurnLatch = false;
    this.slidingStopActive = false;
    this.autoBrakeForDismount = false;
    this.slideBrakeIntensityS = 0;
    this.normalBrakeIntensityS = 0;
    this.walkWarmupTimer = 0;
    this.wTrotS = 0;
    this.wCanterS = 0;
    this.wGallopS = 0;
    this.leftLeadS = 0;
    this.hindKickPulse = 0;
    this.mountRollDegTarget = 0;
    this.mountDipMTarget = 0;
    this.mountRollDegS = 0;
    this.mountDipMS = 0;
    this.gaitLabel = 'idle';

    for (let i = 0; i < 4; i++) {
      const rw = this.restHoofWorld(i);
      const h = this.hooves[i];
      h.mode = 'stance';
      h.x = h.liftX = h.landX = rw.x;
      h.y = h.liftY = h.landY = rw.y;
      h.z = h.liftZ = h.landZ = rw.z;
      h.liftBodyX = h.landBodyX = this.x;
      h.liftBodyZ = h.landBodyZ = this.z;
      h.pitchRad = 0;
      h.swingT = 0;
      h.swingStartPhase = 0;
      h.swingPhaseSpan = 0.45;
      h.stanceAge = 0.2;
      h.landLocked = false;
      h.isStepFix = false;
    }

    this.writeCurrentSnapshot();
    copySnapshot(this.prevSnap, this.curSnap);
  }

  setVelocityCommand(vx: number, vz: number) {
    this.cmdMode = 'velocity';
    this.cmdVx = vx;
    this.cmdVz = vz;
    this.navWaypoints.length = 0;
  }

  stopCommand() {
    this.pathQueue.length = 0;
    if (this.cmdMode !== 'none') {
      this.cmdMode = 'none';
      this.cmdVx = 0;
      this.cmdVz = 0;
      this.navWaypoints.length = 0;
    }
  }

  /**
   * Kontrol Tali Kendali RDR2 (`Left Ctrl`):
   *   • Saat kuda sedang melaju maju -> menarik kendali untuk mengerem aktif (*Rein Brake*).
   *   • Saat kuda sudah berhenti & `Ctrl` tetap ditahan -> kuda melangkah mundur sangat pelan & berat (*Rein-Back* ~0.58 m/s).
   */
  setReinControl(held: boolean, steerRight = 0) {
    if (!held) {
      this.wasBrakingFromForward = false;
      this.reinStoppedTimer = 0;
    }
    this.reinCtrlHeld = held;
    this.reinSteerInput = clamp(steerRight, -1, 1);
  }

  /** Picu rem gesek Western Sliding Stop saat klik/tahan `Ctrl` pada kecepatan tinggi (`>= 4.2 m/s`)! */
  triggerSlidingStop(drift = 0) {
    if (this.specialState !== 'none') return;
    if (this.signedForwardSpeed >= 4.0) {
      this.slidingStopActive = true;
      this.wasBrakingFromForward = true;
      this.stopCommand();
      if (drift !== 0) {
        this.driftSign = Math.sign(drift);
        this.driftSpeed = Math.hypot(this.vx, this.vz);
        this.driftDirX = this.vx / Math.max(1e-4, this.driftSpeed);
        this.driftDirZ = this.vz / Math.max(1e-4, this.driftSpeed);
        this.driftYaw = 0;
        this.driftHeading0 = this.heading;
      }
    }
  }

  cancelSlidingStop() {
    this.slidingStopActive = false;
  }

  /** Kunci rem otomatis ketika user menekan `[E]` saat kuda melaju pelan / tanpa gas agar kuda berhenti dulu lalu turun otomatis! */
  setAutoBrakeForDismount(active: boolean) {
    this.autoBrakeForDismount = active;
    if (active) {
      this.stopCommand();
      if (this.signedForwardSpeed >= 4.2) {
        this.slidingStopActive = true;
      }
    } else {
      this.slidingStopActive = false;
    }
  }

  get isSlidingStopActive(): boolean {
    return this.slideBrakeIntensityS > 0.22;
  }

  /** Intensitas emisi debu tanah berdasarkan status rem (Sliding Stop kencang vs rem sedang/lambat vs gallop tajam). */
  getDustTelemetry() {
    const isAir = this.specialState === 'jump' || this.specialState === 'rear';
    if (isAir) {
      return { slideIntensity: 0, brakeIntensity: 0, gallopIntensity: 0 };
    }
    const gallopCentripetal =
      this.speed >= 6.8
        ? clamp((this.speed - 6.8) / 4.0 * 0.45 + Math.abs(this.centripetalAccelS) / 14 * 0.55, 0, 1)
        : 0;
    return {
      slideIntensity: this.slideBrakeIntensityS,
      brakeIntensity: this.normalBrakeIntensityS,
      gallopIntensity: gallopCentripetal,
    };
  }

  /** Jalan mandiri menggunakan A* Pathfinding `NavSystem` (dipakai untuk siulan `[H]`, klik lantai, & jelajah AI). */
  moveTo(tx: number, tz: number, speed = 4.5, stopRadius = 0.65, exitSpeed = 0) {
    this.pathQueue.length = 0;
    this.setTarget(tx, tz, speed, stopRadius, exitSpeed);
  }

  /**
   * Ikuti lintasan waypoint (film): titik tengah dilewati pada kecepatan `exit` lalu kuda langsung mengambil titik
   * berikutnya — tidak bergantung jadwal waktu, jadi tak pernah kebablasan di tikungan atau berhenti di tengah rute.
   */
  followPath(pts: ReadonlyArray<{ x: number; z: number; v: number; exit: number }>) {
    if (!pts.length) return;
    this.pathQueue = pts.slice(1).map((p) => ({ ...p }));
    const p0 = pts[0];
    this.setTarget(p0.x, p0.z, p0.v, 0.65, p0.exit);
  }

  private pathQueue: Array<{ x: number; z: number; v: number; exit: number }> = [];

  private setTarget(tx: number, tz: number, speed: number, stopRadius: number, exitSpeed: number) {
    this.cmdMode = 'target';
    this.targetX = tx;
    this.targetZ = tz;
    this.targetSpeed = clamp(speed, 1.2, this.gallopMaxSpeed);
    this.targetExitSpeed = clamp(exitSpeed, 0, this.targetSpeed);
    this.targetStopRadius = Math.max(this.preciseTarget ? 0.035 : 0.35, stopRadius);
    this.replanPath();
  }

  /** Panggil kuda dengan siulan ala RDR2 (`[H]`): kuda berlari menghampiri & berhenti rapi di samping pemain! */
  whistleCallNear(playerX: number, playerZ: number, playerHeading: number) {
    // Pilih titik 1.75m di samping kanan/depan pemain yang bebas tembok
    const candidates: Array<[number, number]> = [
      [Math.cos(playerHeading) * 1.48 + Math.sin(playerHeading) * 0.35, -Math.sin(playerHeading) * 1.48 + Math.cos(playerHeading) * 0.35],
      [-Math.cos(playerHeading) * 1.48 + Math.sin(playerHeading) * 0.35, Math.sin(playerHeading) * 1.48 + Math.cos(playerHeading) * 0.35],
      [Math.sin(playerHeading) * 1.75, Math.cos(playerHeading) * 1.75],
    ];
    let bestX = playerX + candidates[0][0];
    let bestZ = playerZ + candidates[0][1];
    for (const [ox, oz] of candidates) {
      const cx = playerX + ox;
      const cz = playerZ + oz;
      const safe = this.clampHoofXZAgainstObstacles(cx, cz, this.groundY, 0.42);
      if (Math.hypot(safe.x - cx, safe.z - cz) < 0.06) {
        bestX = safe.x;
        bestZ = safe.z;
        break;
      }
    }
    const dist = Math.hypot(bestX - this.x, bestZ - this.z);
    if (dist < 1.35) return;
    const callSpd = dist > 9 ? 6.8 : dist > 4.5 ? 4.8 : 2.8;
    this.idleStillTimer = 0;
    this.moveTo(bestX, bestZ, callSpd, 0.48);
  }

  private replanPath() {
    this.navReplanTimer = 0.6;
    if (this.nav) {
      const targetGround = this.terrain.heightAt(this.targetX, this.targetZ, this.groundY);
      const pts = this.nav.findPath(this.x, this.z, this.groundY, this.targetX, this.targetZ, targetGround);
      if (pts && pts.length > 0) {
        this.navWaypoints = pts;
        this.navWpIdx = 0;
        return;
      }
    }
    this.navWaypoints = [{ x: this.targetX, z: this.targetZ }];
    this.navWpIdx = 0;
  }

  /**
   * Sistem Aksi Tombol `Space` Rasional ala Red Dead Redemption 2:
   *   1. **Hanya saat benar-benar DIAM** (`speed < 0.18 m/s` & tidak sedang digas):
   *      -> **Standing Rear-Up ala Logo Ferrari** (berdiri gagah 2 kaki belakang, kaki depan kiri terangkat tinggi & kanan lebih rendah)!
   *   2. **Saat sedang BERJALAN LAMBAT** (`speed < 4.35 m/s`, atau baru mulai digas):
   *      -> Kuda tidak bisa langsung melompat dari jalan pelan! Kuda otomatis memacu **Lari Pendek (`jump_runup`, sepersekian detik)**
   *         untuk membangun momentum, lalu masuk ke **Ancang-Ancang (`jump_windup`)**, baru **Melompat (`jump`)**!
   *   3. **Saat sudah BERLARI KENCANG** (`speed >= 4.35 m/s`):
   *      -> Kuda menekuk pinggul mengambil **Ancang-Ancang (`jump_windup`, ~0.27s)** terlebih dahulu sebelum menolak melompat ke udara!
   */
  triggerSpaceAction() {
    if (this.specialState !== 'none') return;
    if (this.reinCtrlHeld || this.signedForwardSpeed < -0.05) return;
    this.idleStillTimer = 0;

    const cmdSpd = this.cmdMode === 'velocity' ? Math.hypot(this.cmdVx, this.cmdVz) : 0;
    const isStationary = this.speed < 0.20 && cmdSpd < 0.12;

    if (isStationary) {
      this.specialState = 'rear';
      this.specialTimer = 0;
      this.vx = 0;
      this.vz = 0;
      this.turnRate = 0;
      const sn = Math.sin(this.heading);
      const cs = Math.cos(this.heading);
      // Tumpuan kuku belakang sedikit berselisih maju-mundur (staggered) persis siluet kuda jingkrak Ferrari!
      for (const hi of [2, 3] as const) {
        const rw = this.restHoofWorld(hi);
        const stagger = hi === 2 ? 0.055 : -0.045;
        const safe = this.clampHoofXZAgainstObstacles(rw.x + sn * stagger, rw.z + cs * stagger, this.groundY, 0.12);
        this.hooves[hi].mode = 'stance';
        this.hooves[hi].x = safe.x;
        this.hooves[hi].z = safe.z;
        this.hooves[hi].y = this.hoofGroundAt(safe.x, safe.z, this.groundY);
        this.hooves[hi].pitchRad = 0;
      }
    } else {
      // Sedang bergerak pada kecepatan APA PUN (Walk, Trot, Canter, maupun Gallop) -> SELALU melompat responsif!
      this.preJumpSpeed = Math.max(this.speed, 2.4);
      this.specialState = 'jump_gather';
      this.specialTimer = 0;
    }
  }

  /** Picu Ragdoll Kuda Fisika Murni (otomatis saat menabrak dinding kencang / jatuh tinggi, atau manual tombol `[K]`!) */
  triggerRagdoll(crashNormalX = 0, crashNormalZ = 0, impact?: { vx: number; vy: number; vz: number }) {
    if (this.specialState === 'ragdoll' || this.specialState === 'ragdoll_revive') return;
    this.ragdollCrashPreVx = this.vx + (impact?.vx ?? 0);
    this.ragdollCrashPreVz = this.vz + (impact?.vz ?? 0);
    const barrelY = Math.max(this.curSnap.barrelY, this.groundY + HORSE_DIM.barrelCenterY * 0.85);
    const vy = this.specialState === 'jump' ? this.airVy : 0;
    this.ragdoll.activate(
      this.x,
      barrelY,
      this.z,
      this.heading,
      this.ragdollCrashPreVx,
      vy + (impact?.vy ?? 0),
      this.ragdollCrashPreVz,
      this.curSnap.hooves,
      crashNormalX,
      crashNormalZ
    );
    this.specialState = 'ragdoll';
    this.specialTimer = 0;
    this.ragdollRestWait = 0;
    this.gaitLabel = 'ragdoll';
    this.justEnteredRagdoll = true;
    this.stopCommand();
    this.slidingStopActive = false;
    this.autoBrakeForDismount = false;
  }

  get isRagdolling(): boolean {
    return this.specialState === 'ragdoll' || this.specialState === 'ragdoll_revive';
  }

  get isAirborne(): boolean {
    return this.specialState === 'jump' || this.specialState === 'jump_land';
  }

  get isRearing(): boolean {
    return this.specialState === 'rear';
  }

  /** Info fase lompatan, ancang-ancang, pendaratan, & tarikan kendali untuk sinkronisasi postur pengendara (`horseRider.ts`). */
  getRiderActionInfo() {
    const totalAirSpan = this.jumpLaunchVy + Math.sqrt(this.jumpLaunchVy * this.jumpLaunchVy + 2 * GRAVITY * 0.13);
    const uAir = clamp((this.jumpLaunchVy - this.airVy) / Math.max(4.0, totalAirSpan), 0, 1);
    return {
      specialState: this.specialState,
      specialTimer: this.specialTimer,
      pushProgress: this.jumpPushProgress,
      airProgress: uAir,
      landProgress: clamp(this.specialTimer / 0.27, 0, 1),
      reinPull: this.reinPullBlendS,
      slopePitchDeg: this.slopePitchDegS,
      hindKick: this.hindKickPulse,
    };
  }

  /** Dipanggil oleh `HorseMountController` saat karakter menginjak sanggurdi & bertumpu di punggung kuda. */
  setMountWeightReaction(rollDeg: number, dipMeters: number) {
    this.mountRollDegTarget = clamp(rollDeg, -6, 6);
    this.mountDipMTarget = clamp(dipMeters, 0, 0.045);
  }

  /** Kepala kuda selalu alami tegak saat penunggang turun (tidak pernah menunduk secara tidak logis!). */
  setDismountNeckBow(_extraDownDeg: number) {
    this.dismountNeckBowTarget = 0;
  }

  /* ─────────────────── STEP SIMULASI FISIKA & GAIT PREDIKTIF (120 Hz) ─────────────────── */
  step(dt: number) {
    copySnapshot(this.prevSnap, this.curSnap);
    this.simTime += dt;

    // 0. Mode Ragdoll Kuda Fisika Murni 14-Partikel & Bangkit Berdiri Otomatis
    if (this.specialState === 'ragdoll') {
      this.gaitLabel = 'ragdoll';
      this.specialTimer += dt;
      this.ragdoll.step(dt, this.terrain);
      const rs = this.ragdoll.renderState;
      this.vx = (rs.bodyPos.x - this.x) / Math.max(dt, 1e-4);
      this.vz = (rs.bodyPos.z - this.z) / Math.max(dt, 1e-4);
      this.x = rs.bodyPos.x;
      this.z = rs.bodyPos.z;
      this.groundY = rs.groundY;
      this.speed = Math.hypot(this.vx, this.vz);
      this.heading = this.ragdoll.getHeadingFromBody();
      if (this.ragdoll.settled) {
        this.ragdollRestWait += dt;
        if (this.ragdollRestWait >= 0.90) {
          this.specialState = 'ragdoll_revive';
          this.specialTimer = 0;
          this.ragReviveStartPos.copy(rs.bodyPos);
          this.ragReviveStartQuat.copy(rs.bodyQuat);
          this.ragReviveStartNeckDir.copy(rs.neckDirWorld).normalize();
          this.ragReviveStartHeadDir.copy(rs.headDirWorld).normalize();
          for (let i = 0; i < 4; i++) {
            this.ragReviveStartHooves[i].copy(rs.hoovesWorld[i]);
          }
          this.ragReviveHeading = this.ragdoll.getHeadingFromBody();
          // Deteksi kuda rebahan miring ke kiri atau kanan agar ayunan leher penyeimbang 100% searah guling!
          const bUp = new THREE.Vector3(0, 1, 0).applyQuaternion(rs.bodyQuat);
          const wLeft = new THREE.Vector3(Math.cos(this.ragReviveHeading), 0, -Math.sin(this.ragReviveHeading));
          this.ragReviveRollSide = bUp.dot(wLeft) >= 0 ? 1 : -1;
          // Inisialisasi langsung `ragReviveRender` pada tick transisi agar 0 frame kosong (`y=0`) di u=0!
          this.ragReviveRender.bodyPos.copy(rs.bodyPos);
          this.ragReviveRender.bodyQuat.copy(rs.bodyQuat);
          this.ragReviveRender.groundY = rs.groundY;
          this.ragReviveRender.neckDirWorld.copy(rs.neckDirWorld);
          this.ragReviveRender.headDirWorld.copy(rs.headDirWorld);
          this.ragReviveRender.headRollRad = 0;
          this.ragReviveRender.tailLiftRad = 0.25;
          for (let i = 0; i < 4; i++) {
            this.ragReviveRender.hoovesWorld[i].copy(rs.hoovesWorld[i]);
            this.ragReviveRender.midsWorld[i].copy(rs.midsWorld[i]);
          }
        }
      }
      return;
    }

    if (this.specialState === 'ragdoll_revive') {
      // ═══════════════════════════════════════════════════════════════════════════════════════════════
      //  BIOMEKANIKA BANGKIT KUDA ASLI 5-FASE (`2.20s` — 0% Melayang! Kaki Depan Duluan seperti Kuda Nyata!)
      //   1. `0.00..0.24` : Ayun leher penyeimbang -> guling dari sisi ke dada/sternum (badan TETAP di tanah!) + lipat 4 kaki
      //   2. `0.24..0.46` : Julurkan KEDUA KAKI DEPAN JAUH KE DEPAN (+0.92m, bergantian FL lalu FR!) menancap kuat di tanah,
      //                     kaki belakang terlipat rapat di bawah perut, leher merunduk maju siap tumpu!
      //   3. `0.44..0.70` : DADA NAIK DULUAN! ("Dog-Sitting" pitch +29°, bokong MASIH RENDAH dekat tanah, kuku depan terkunci!)
      //   4. `0.68..0.89` : LEDAKAN OTOT PINGGUL BELAKANG -> bokong terangkat penuh + dorongan maju + langkah penyeimbang!
      //   5. `0.88..1.00` : Stabilisasi bobot + kibasan kepala/leher alami membersihkan debu -> transisi mulus ke `idle`!
      // ═══════════════════════════════════════════════════════════════════════════════════════════════
      const REV_DUR = 2.20;
      this.specialTimer += dt;
      const u = clamp(this.specialTimer / REV_DUR, 0, 1);

      const snR = Math.sin(this.ragReviveHeading);
      const csR = Math.cos(this.ragReviveHeading);
      const fwdX = snR, fwdZ = csR;
      const leftX = csR, leftZ = -snR;

      const sSternal = smoothstep(0.0, 0.24, u);        // Guling ke dada di tanah (y tetap rendah!)
      const sReachFL = smoothstep(0.20, 0.40, u);       // Kaki depan kiri menjulur jauh ke depan duluan!
      const sReachFR = smoothstep(0.26, 0.46, u);       // Kaki depan kanan menyusul menancap kuat!
      const sFrontRise = smoothstep(0.44, 0.70, u);     // FASE IKONIK KUDA: Dada terangkat tinggi dulu (+29°), bokong masih rendah!
      const sHindThrust = smoothstep(0.68, 0.89, u);    // FASE 4: Otot paha belakang meledak mengangkat bokong + dorong maju!
      const sSettle = smoothstep(0.87, 1.0, u);

      // Pergeseran maju alami akibat tolakan kaki belakang (+0.34m), aman dari tembok!
      const fwdShift = lerp(lerp(0.0, 0.14, sFrontRise), 0.34, sHindThrust);
      const rawX = this.ragReviveStartPos.x + fwdX * fwdShift;
      const rawZ = this.ragReviveStartPos.z + fwdZ * fwdShift;
      const safeBody = this.clampHoofXZAgainstObstacles(rawX, rawZ, this.groundY, 0.42);
      const gHere = this.terrain.heightAt(safeBody.x, safeBody.z, this.groundY);

      // Tinggi pusat barrel: TETAP di tanah (`0.36m`) saat guling & julur kaki depan -> naik separuh (`0.68m`) saat dog-sit -> penuh (`0.97m`) saat bokong naik!
      const startRelY = Math.max(0.32, this.ragReviveStartPos.y - gHere);
      const settleDip = -Math.sin(sSettle * Math.PI) * 0.018;
      const barrelRelY =
        lerp(
          lerp(
            lerp(startRelY, 0.37, sSternal),
            0.68,
            sFrontRise
          ),
          HORSE_DIM.barrelCenterY,
          sHindThrust
        ) + settleDip;

      // Pitch badan kuda (`+deg` = DADA/HIDUNG NAIK, BOKONG RENDAH -> di Three.js pakai `-pitchDeg * DEG` pada X lokal!)
      // Puncak `+29°` pada `u = 0.66` (dada tegak oleh kaki depan lurus, bokong masih dekat tanah!) -> datar `0°` saat bokong naik!
      const frontUpPitchDeg =
        lerp(
          lerp(2.0, 29.0, sFrontRise),
          -2.5,
          sHindThrust
        ) * (1 - sSettle);
      const rollSwayDeg = Math.sin(sFrontRise * Math.PI) * (this.ragReviveRollSide * 3.5);

      const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.ragReviveHeading);
      const qPitchRoll = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(-frontUpPitchDeg * (Math.PI / 180), 0, rollSwayDeg * (Math.PI / 180), 'YXZ')
      );
      const qProc = qYaw.clone().multiply(qPitchRoll);

      const rr = this.ragReviveRender;
      rr.groundY = gHere;
      rr.bodyPos.set(safeBody.x, gHere + barrelRelY, safeBody.z);
      // Guling mulus dari `ragReviveStartQuat` (rebahan samping) -> `qProc` (dada di tanah -> dog-sit -> berdiri!)
      rr.bodyQuat.copy(this.ragReviveStartQuat).slerp(qProc, sSternal);

      // Arah Leher & Kepala sebagai Bandul Penyeimbang Berat (dimulai PERSIS dari `ragReviveStartNeckDir` — 0% patah!)
      //  • Fase 1: Mengayun ke sisi guling membantu menggulingkan barrel 500kg
      //  • Fase 2–3: Merunduk & menjulur maju (`nod`) untuk mengungkit dada naik di atas kaki depan!
      //  • Fase 4–5: Tegak gagah (`32°`) + kibasan kepala alami (`headRoll`) membersihkan debu!
      const heaveBell = Math.sin(sSternal * Math.PI);
      const nodDown = Math.sin(smoothstep(0.32, 0.72, u) * Math.PI);
      const neckFwd = lerp(lerp(0.45, 0.88, smoothstep(0.22, 0.56, u)), 0.52, sHindThrust) + nodDown * 0.14;
      const neckUp = lerp(lerp(0.55, 0.42, smoothstep(0.22, 0.56, u)), 0.86, sHindThrust) - nodDown * 0.20;
      const neckLat = -this.ragReviveRollSide * heaveBell * 0.48;
      const procNeckDir = new THREE.Vector3(
        fwdX * neckFwd + leftX * neckLat,
        Math.max(0.15, neckUp),
        fwdZ * neckFwd + leftZ * neckLat
      ).normalize();
      rr.neckDirWorld.copy(this.ragReviveStartNeckDir).lerp(procNeckDir, smoothstep(0.0, 0.24, u)).normalize();

      const shakeEnv = smoothstep(0.84, 0.90, u) * (1 - smoothstep(0.95, 1.0, u));
      const headShakeWave = Math.sin((u - 0.84) * Math.PI * 10) * shakeEnv;
      const procHeadDir = new THREE.Vector3(
        fwdX * 0.90 + leftX * (headShakeWave * 0.26 + neckLat * 0.35),
        lerp(-0.42, -0.26, sHindThrust) - nodDown * 0.12,
        fwdZ * 0.90 + leftZ * (headShakeWave * 0.26 + neckLat * 0.35)
      ).normalize();
      rr.headDirWorld.copy(this.ragReviveStartHeadDir).lerp(procHeadDir, smoothstep(0.0, 0.24, u)).normalize();
      rr.headRollRad = headShakeWave * 0.22;
      rr.tailLiftRad = 0.20 + Math.sin(sHindThrust * Math.PI) * 0.38;

      this.x = rr.bodyPos.x;
      this.z = rr.bodyPos.z;
      this.groundY = gHere;
      this.heading = this.ragReviveHeading;
      this.vx = 0;
      this.vz = 0;
      this.speed = 0;

      // Hitung posisi kuku tiap fase dalam ruang dunia (0.0mm selip selama fase dorong!):
      const bx0 = this.ragReviveStartPos.x;
      const bz0 = this.ragReviveStartPos.z;
      const gAt = (px: number, pz: number) => this.hoofGroundAt(px, pz, gHere);

      for (let i = 0; i < 4; i++) {
        const isFront = i < 2;
        const side = i % 2 === 0 ? 1 : -1;
        const standW = this.restHoofWorld(i);
        const startH = this.ragReviveStartHooves[i];

        if (isFront) {
          // 1) Lipat di bawah dada saat berguling ke sternum (`u = 0..0.24`)
          const tuckX = bx0 + fwdX * 0.22 + leftX * (side * 0.21);
          const tuckZ = bz0 + fwdZ * 0.22 + leftZ * (side * 0.21);
          const tuckP = new THREE.Vector3(tuckX, gAt(tuckX, tuckZ) + 0.02, tuckZ);

          // 2) Julurkan JAUH KE DEPAN & KUNCI DI TANAH (`FL: +0.92m`, `FR: +0.84m`)!
          const reachDist = i === 0 ? 0.92 : 0.84;
          const plantX = bx0 + fwdX * reachDist + leftX * (side * 0.175);
          const plantZ = bz0 + fwdZ * reachDist + leftZ * (side * 0.175);
          const plantP = new THREE.Vector3(plantX, gAt(plantX, plantZ), plantZ);

          // 3) Langkah penyeimbang singkat ke `standW` saat bokong terangkat penuh (`u = 0.76..0.92`)
          const tReach = i === 0 ? sReachFL : sReachFR;
          const tBalStep = i === 0 ? smoothstep(0.80, 0.93, u) : smoothstep(0.75, 0.89, u);

          const p = new THREE.Vector3().lerpVectors(startH, tuckP, sSternal);
          p.lerp(plantP, tReach);
          const reachArc = Math.sin(tReach * Math.PI) * 0.075;
          p.lerp(new THREE.Vector3(standW.x, standW.y, standW.z), tBalStep);
          const balArc = Math.sin(tBalStep * Math.PI) * 0.085;
          p.y = gAt(p.x, p.z) + reachArc + balArc;
          rr.hoovesWorld[i].copy(p);
        } else {
          // Kaki Belakang: Terlipat rapat di bawah perut/panggul (`-0.24m`) -> terkunci menjejak saat tolakan paha -> langkah rapi ke `standW`!
          const coilDist = i === 2 ? -0.24 : -0.32;
          const coilX = bx0 + fwdX * coilDist + leftX * (side * 0.21);
          const coilZ = bz0 + fwdZ * coilDist + leftZ * (side * 0.21);
          const coilP = new THREE.Vector3(coilX, gAt(coilX, coilZ), coilZ);

          const tHindStep = i === 2 ? smoothstep(0.78, 0.92, u) : smoothstep(0.83, 0.96, u);
          const p = new THREE.Vector3().lerpVectors(startH, coilP, smoothstep(0.0, 0.34, u));
          p.lerp(new THREE.Vector3(standW.x, standW.y, standW.z), tHindStep);
          const stepArc = Math.sin(tHindStep * Math.PI) * 0.08;
          p.y = gAt(p.x, p.z) + stepArc;
          rr.hoovesWorld[i].copy(p);
        }
      }

      if (u >= 1) {
        this.reset(this.x, this.z, this.ragReviveHeading, this.groundY);
      }
      return;
    }

    // 1. Jelajah AI Mandiri (bila diaktifkan dan kuda sedang tidak ditunggangi / tidak diberi perintah)
    if (this.autonomousRoam && !this.isMountedOrBusy && this.cmdMode === 'none' && this.specialState === 'none') {
      this.roamIdleTimer -= dt;
      if (this.roamIdleTimer <= 0) {
        const ang = (Math.sin(this.simTime * 1.7) * 2.4 + this.heading + 1.1) % (Math.PI * 2);
        const dist = 4.5 + ((Math.abs(Math.cos(this.simTime * 2.3)) * 5.5) | 0);
        const rx = this.x + Math.sin(ang) * dist;
        const rz = this.z + Math.cos(ang) * dist;
        this.terrain.refY = this.groundY;
        const col = this.terrain.collideCircle(rx, rz, 0.5);
        this.moveTo(col.x, col.z, 1.85 + (dist > 7 ? 1.6 : 0), 0.75);
        this.roamIdleTimer = 5.5 + (dist % 4);
      }
    }

    // 2. Evaluasi Target Pathfinding (`cmdMode === 'target'`)
    let desVx = 0;
    let desVz = 0;
    if (this.cmdMode === 'velocity') {
      desVx = this.cmdVx;
      desVz = this.cmdVz;
    } else if (this.cmdMode === 'target') {
      const distGoal = Math.hypot(this.targetX - this.x, this.targetZ - this.z);
      const passThrough = this.targetExitSpeed > 0.5;
      // waypoint lintasan: radius lolos membesar dengan kecepatan (kuda pacu memotong tikungan, tak mengejar titik 0.75 m)
      const passR = passThrough ? clamp(this.speed * 0.16, 1.0, 2.4) : this.targetStopRadius;
      if (distGoal <= passR) {
        const nextLeg = passThrough ? this.pathQueue.shift() : undefined;
        if (nextLeg) {
          this.setTarget(nextLeg.x, nextLeg.z, nextLeg.v, 0.65, nextLeg.exit);
          const ndx = nextLeg.x - this.x;
          const ndz = nextLeg.z - this.z;
          const ndm = Math.max(1e-4, Math.hypot(ndx, ndz));
          const hold = Math.max(this.targetExitSpeed, Math.min(this.speed, nextLeg.v));
          desVx = (ndx / ndm) * hold;
          desVz = (ndz / ndm) * hold;
        } else if (passThrough) {
          // lewat terus searah laju sampai perintah berikutnya datang (tidak pernah mengerem di tengah rute)
          const hx = Math.sin(this.heading);
          const hz = Math.cos(this.heading);
          this.cmdMode = 'velocity';
          this.cmdVx = hx * this.targetExitSpeed;
          this.cmdVz = hz * this.targetExitSpeed;
          this.navWaypoints.length = 0;
          desVx = this.cmdVx;
          desVz = this.cmdVz;
        } else {
          this.stopCommand();
        }
      } else {
        this.navReplanTimer -= dt;
        if (this.navReplanTimer <= 0 && this.nav) this.replanPath();
        const wpAccept = clamp(this.speed * 0.12, 0.75, 1.8);
        while (this.navWpIdx < this.navWaypoints.length - 1) {
          const wp = this.navWaypoints[this.navWpIdx];
          if (Math.hypot(wp.x - this.x, wp.z - this.z) < wpAccept) this.navWpIdx++;
          else break;
        }
        const wp = this.navWaypoints[this.navWpIdx] ?? { x: this.targetX, z: this.targetZ };
        const dx = wp.x - this.x;
        const dz = wp.z - this.z;
        const dm = Math.max(1e-4, Math.hypot(dx, dz));
        // Kurva pengereman antisipatif v = sqrt(v_keluar² + 2·a·d): berhenti tepat di tujuan, atau hanya melambat ke
        // kecepatan lintasan bila titik ini sekadar waypoint.
        const remDist = Math.max(0, distGoal - (passThrough ? passR : this.targetStopRadius * 0.55));
        const brakeA = passThrough ? 4.2 : this.preciseTarget ? 1.95 : 2.35;
        let spd = Math.min(this.targetSpeed, Math.max(0.85, Math.sqrt(this.targetExitSpeed ** 2 + 2 * brakeA * remDist)));
        // Tikungan jalur A*: melambat sebelum belokan sesuai batas cengkeraman lateral kuku (a_lat ≈ 11 m/s²)
        if (this.navWpIdx < this.navWaypoints.length - 1) {
          const nx = this.navWaypoints[this.navWpIdx + 1];
          const ax = Math.atan2(dx, dz);
          const bx = Math.atan2(nx.x - wp.x, nx.z - wp.z);
          const theta = Math.abs(wrapAngle(bx - ax));
          if (theta > 0.12) {
            const rTurn = Math.max(2.5, wpAccept / Math.max(0.05, Math.tan(theta * 0.5)));
            const vCorner = Math.sqrt(11 * rTurn);
            spd = Math.min(spd, Math.max(2.4, Math.sqrt(vCorner * vCorner + 2 * 4.2 * Math.max(0, dm - wpAccept))));
          }
        }
        // Anti-orbit: titik tujuan di dalam lingkaran belok → turunkan kecepatan sampai radius belok muat (r = d / 2·sin α)
        const alpha = Math.abs(wrapAngle(Math.atan2(dx, dz) - this.heading));
        if (alpha > 0.3) {
          const rNeed = dm / (2 * Math.sin(Math.min(alpha, Math.PI / 2)));
          spd = Math.min(spd, Math.max(2.2, Math.sqrt(10 * rNeed)));
        }
        desVx = (dx / dm) * spd;
        desVz = (dz / dm) * spd;
      }
    }

    // 3. Kemudi & Dinamika Kecepatan Badan Kuda (Kuda Otonom Patuh Arahan Pemain ala RDR2 — Berat, Rasional & Prediktif!)
    let desSpeed = Math.hypot(desVx, desVz);
    let headDiff = 0;

    if (this.specialState === 'rear') {
      desVx = 0;
      desVz = 0;
      desSpeed = 0;
    }

    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const curSignedFwd = this.vx * fwdX + this.vz * fwdZ;

    if (this.jumpLandDipTimer > 0) {
      this.jumpLandDipTimer = Math.max(0, this.jumpLandDipTimer - dt);
    }

    if (this.specialState === 'jump_runup') {
      const autoRunSpd = Math.max(desSpeed, 5.1);
      if (desSpeed > 0.08) {
        const sc = autoRunSpd / desSpeed;
        desVx *= sc;
        desVz *= sc;
      } else {
        desVx = fwdX * autoRunSpd;
        desVz = fwdZ * autoRunSpd;
      }
      desSpeed = autoRunSpd;
    }

    if (desSpeed <= 0.08 && this.speed < 0.32 && this.specialState === 'none') {
      this.walkWarmupTimer = Math.max(0, this.walkWarmupTimer - dt * 2.4);
    }

    const isJumpPhase =
      this.specialState === 'jump_gather' ||
      this.specialState === 'jump_push' ||
      this.specialState === 'jump';

    const prevVx = this.vx;
    const prevVz = this.vz;

    if (this.slidingStopActive && this.driftSign === 0 && (curSignedFwd <= 0.35 || this.specialState !== 'none')) {
      this.slidingStopActive = false;
    }
    if (this.reinCtrlHeld && curSignedFwd >= 4.2 && this.specialState === 'none') {
      this.slidingStopActive = true;
    }

    const activeHardBrake =
      this.specialState === 'none' &&
      (this.reinCtrlHeld || this.slidingStopActive || this.autoBrakeForDismount);

    if (activeHardBrake) {
      this.inUTurnLatch = false;
      this.walkWarmupTimer = Math.max(0, this.walkWarmupTimer - dt * 2.5);
      this.reinPullBlendS = lerp(this.reinPullBlendS, 1, Math.min(1, dt * 10));

      if (this.driftSign !== 0 && this.slidingStopActive) {
        // Drift: luncur searah datang, badan memutar sampai ±65°, rem keras seperti sliding stop
        this.wasBrakingFromForward = true;
        this.reinStoppedTimer = 0;
        const decel = 5.4 + 0.6 * this.driftSpeed;
        this.driftSpeed = Math.max(0, this.driftSpeed - decel * dt);
        this.driftYaw = Math.min(1.13, this.driftYaw + dt * (0.9 + 0.32 * this.driftSpeed));
        const prevH = this.heading;
        this.heading = wrapAngle(this.driftHeading0 + this.driftSign * this.driftYaw);
        this.turnRate = wrapAngle(this.heading - prevH) / Math.max(dt, 1e-4);
        this.vx = this.driftDirX * this.driftSpeed;
        this.vz = this.driftDirZ * this.driftSpeed;
        if (this.driftSpeed <= 0.05) {
          this.vx = 0;
          this.vz = 0;
          this.turnRate = 0;
          this.slidingStopActive = false;
          this.driftSign = 0;
        }
      } else if (curSignedFwd > 0.08) {
        this.wasBrakingFromForward = true;
        this.reinStoppedTimer = 0;
        const turnDelta = clamp(-this.turnRate, -4.5 * dt, 4.5 * dt);
        this.turnRate += turnDelta;
        // Rem kencang Western Sliding Stop (`slidingStopActive`) vs rem biasa pada kecepatan lambat/sedang:
        const activeBrakeDecel = this.slidingStopActive
          ? 5.8 + 0.72 * curSignedFwd
          : 3.6 + 0.85 * curSignedFwd;
        const nextFwd = Math.max(0, curSignedFwd - activeBrakeDecel * dt);
        this.vx = fwdX * nextFwd;
        this.vz = fwdZ * nextFwd;
      } else {
        this.slidingStopActive = false;
        this.reinStoppedTimer += dt;
        if (!this.reinCtrlHeld || this.autoBrakeForDismount || (this.wasBrakingFromForward && this.reinStoppedTimer < 0.16)) {
          this.vx = 0;
          this.vz = 0;
          this.turnRate = lerp(this.turnRate, 0, Math.min(1, dt * 10));
        } else {
          const MAX_REIN_BACK_SPEED = 0.58;
          const revTurn = -this.reinSteerInput * 1.15;
          const turnDelta = clamp(revTurn - this.turnRate, -3.5 * dt, 3.5 * dt);
          this.turnRate += turnDelta;
          this.heading = wrapAngle(this.heading + this.turnRate * dt);
          const nextSigned = Math.max(-MAX_REIN_BACK_SPEED, curSignedFwd - 1.55 * dt);
          this.vx = Math.sin(this.heading) * nextSigned;
          this.vz = Math.cos(this.heading) * nextSigned;
        }
      }
    } else if (isJumpPhase) {
      // PENTING: Selama Ancang-Ancang (`jump_gather`), Tolakan Kaki Belakang (`jump_push`), & Melayang (`jump`),
      // KECEPATAN KUDA TETAP PENUH 100% (`preJumpSpeed`)! Perlambatan HANYA terjadi sesaat ketika kaki depan mendarat!
      this.turnRate += clamp(-this.turnRate, -3.5 * dt, 3.5 * dt);
      this.heading = wrapAngle(this.heading + this.turnRate * 0.25 * dt);
      this.vx = Math.sin(this.heading) * this.preJumpSpeed;
      this.vz = Math.cos(this.heading) * this.preJumpSpeed;
    } else if (desSpeed > 0.08 && this.specialState !== 'rear') {
      this.reinPullBlendS = lerp(this.reinPullBlendS, 0, Math.min(1, dt * 8));
      const wantYaw = Math.atan2(desVx, desVz);
      let rawDiff = wrapAngle(wantYaw - this.heading);

      if (Math.abs(rawDiff) > 2.15) {
        if (!this.inUTurnLatch) {
          this.inUTurnLatch = true;
          this.uTurnSign = rawDiff >= 0 ? 1 : -1;
        }
        if (Math.abs(rawDiff) > 2.65) {
          rawDiff = Math.abs(rawDiff) * this.uTurnSign;
        }
      } else if (Math.abs(rawDiff) < 1.10) {
        this.inUTurnLatch = false;
      }

      headDiff = rawDiff;
      const absDiff = Math.abs(rawDiff);

      // FISIKA MOMENTUM 2D NYATA + GAYA SENTRIPETAL (`F_c = m·a_c`) DARI TUMPUAN KUKU TERKUNCI DI TANAH (`0.0mm` SELIP):
      //  • Kuda yang berlari membawa vektor momentum nyata `(vx, vz)`.
      //  • Batas kecepatan sudut (`maxTurnRate`) diselaraskan dengan panjang tumpuan kaki di tanah agar kuku tetap 100% terkunci
      //    di titik pijakan (tidak pernah meluncur seperti es dan tidak pernah memelintir kaki 45° ke samping!).
      const speedFlex = 1 - smoothstep(1.40, 12.50, this.speed);
      const agiFactor = clamp(0.95 + (this.agility - 1.0) * 0.16, 0.90, 1.15);
      const maxCentripetalGrip = (12.8 + 1.8 * speedFlex) * agiFactor;
      const tractionTurnCap = maxCentripetalGrip / Math.max(2.60, this.speed);
      const maxTurnRate = Math.min(lerp(1.48, 1.72, speedFlex), tractionTurnCap) * agiFactor;
      const desiredTurnRate = clamp(rawDiff * lerp(3.2, 4.0, speedFlex) * agiFactor, -maxTurnRate, maxTurnRate);
      const maxTurnAccel = lerp(8.5, 9.5, speedFlex) * agiFactor;
      this.turnRate += clamp(desiredTurnRate - this.turnRate, -maxTurnAccel * dt, maxTurnAccel * dt);

      this.heading = wrapAngle(this.heading + this.turnRate * dt);

      // Proyeksikan momentum inersia `(vx, vz)` saat ini ke sumbu badan baru `(newFwd, newLeft)`:
      const newFwdX = Math.sin(this.heading);
      const newFwdZ = Math.cos(this.heading);
      const newLeftX = Math.cos(this.heading);
      const newLeftZ = -Math.sin(this.heading);
      const momFwd = this.vx * newFwdX + this.vz * newFwdZ;
      const momLat = this.vx * newLeftX + this.vz * newLeftZ;

      const isSprintOrRunup = desSpeed > 2.55 || this.specialState === 'jump_runup';
      const effectiveDesSpeed = desSpeed;
      this.walkWarmupTimer = Math.min(1.0, this.walkWarmupTimer + dt * 4.0);

      // Bedakan Manuver Jalan Biasa (`Walk`) vs Manuver Lari Bermomentum Tinggi (`Trot / Canter / Gallop`):
      //  • Saat Jalan Biasa (`isWalkRegime`): kecepatan & ritme langkah tetap tenang konstan saat putar balik!
      //  • Saat Lari (`!isWalkRegime`) & berbelok tajam/putar balik (`absDiff > 0.95`): kuda meredam momentum majunya dulu
      //    dengan kaki belakang sebelum kembali memacu ke arah baru!
      const isWalkRegime = desSpeed <= 2.35 && this.speed <= 2.45;
      const runCutbackLoad = isWalkRegime
        ? 0
        : smoothstep(0.95, 2.35, absDiff) * smoothstep(2.20, 5.20, Math.max(this.speed, desSpeed));

      let targetFwd: number;
      if (this.preciseTarget && this.cmdMode === 'target') {
        // Langkahkan kaki di tempat sebelum berangkat. Dekati tujuan tanpa radius putar minimum.
        const remaining = Math.hypot(this.targetX - this.x, this.targetZ - this.z);
        targetFwd = Math.min(effectiveDesSpeed, 4 * remaining) * (1 - smoothstep(0.16, 0.82, absDiff));
      } else if (isWalkRegime) {
        const walkKeep = lerp(1.0, 0.93, smoothstep(1.80, 2.90, absDiff));
        targetFwd = Math.max(0.90, effectiveDesSpeed * walkKeep);
      } else {
        targetFwd = lerp(effectiveDesSpeed, Math.min(effectiveDesSpeed, 2.55), runCutbackLoad);
      }

      let nextVFwd = momFwd;
      if (this.jumpLandDipTimer > 0) {
        const elapsedLand = 0.42 - this.jumpLandDipTimer;
        const dipSpd = Math.max(2.2, this.preJumpSpeed * 0.66);
        if (elapsedLand < 0.18) {
          const uDip = elapsedLand / 0.18;
          nextVFwd = lerp(this.preJumpSpeed, dipSpd, smoothstep(0, 1, uDip));
        } else {
          const uRec = (elapsedLand - 0.18) / 0.24;
          const resumeGoal = Math.max(targetFwd, this.preJumpSpeed * 0.99);
          nextVFwd = lerp(dipSpd, resumeGoal, smoothstep(0, 1, uRec));
        }
      } else if (momFwd < 0) {
        // Sisa momentum arah lama yang berlawanan diredam kuat oleh traksi kuku di tanah:
        nextVFwd = Math.min(targetFwd, momFwd + 9.2 * agiFactor * dt);
      } else if (targetFwd >= momFwd) {
        const maxAccel =
          this.specialState === 'jump_runup'
            ? 7.5
            : isSprintOrRunup
            ? lerp(5.4, 8.6, smoothstep(0.4, 8.5, momFwd))
            : 3.6;
        nextVFwd = Math.min(targetFwd, momFwd + maxAccel * dt);
      } else {
        // Saat pemain melepas Shift (lurus melambat alami): turun mulus bertahap Gallop -> Canter -> Trot -> Walk!
        // Saat banting belok tajam (`runCutbackLoad > 0`): kuda mengerem momentum dengan kuat memakai kaki belakang!
        const naturalSlowDecel = 2.15 + 0.24 * momFwd;
        const maxDecel = naturalSlowDecel + 5.8 * runCutbackLoad;
        nextVFwd = Math.max(targetFwd, momFwd - maxDecel * dt);
      }

      // Redaman Momentum Samping (`momLat`) oleh GAYA SENTRIPETAL (`Centripetal Force`) maksimum traksi tanah:
      const latCentripetalImpulse = clamp(-momLat, -maxCentripetalGrip * dt, maxCentripetalGrip * dt);
      const nextVLat = momLat + latCentripetalImpulse;

      this.vx = newFwdX * nextVFwd + newLeftX * nextVLat;
      this.vz = newFwdZ * nextVFwd + newLeftZ * nextVLat;
    } else {
      this.inUTurnLatch = false;
      this.reinPullBlendS = lerp(this.reinPullBlendS, 0, Math.min(1, dt * 8));
      this.turnRate += clamp(-this.turnRate, -4.2 * dt, 4.2 * dt);
      if (this.jumpLandDipTimer > 0 && curSignedFwd > 0.1) {
        const elapsedLand = 0.42 - this.jumpLandDipTimer;
        const dipSpd = Math.max(1.6, this.preJumpSpeed * 0.64);
        const nextSpd =
          elapsedLand < 0.18
            ? lerp(this.preJumpSpeed, dipSpd, smoothstep(0, 1, elapsedLand / 0.18))
            : Math.max(0, this.speed - 2.6 * dt);
        this.vx = fwdX * nextSpd;
        this.vz = fwdZ * nextSpd;
      } else if (curSignedFwd < -0.01) {
        const nextRev = Math.min(0, curSignedFwd + 1.45 * dt);
        this.vx = fwdX * nextRev;
        this.vz = fwdZ * nextRev;
      } else if (this.speed > 0.001) {
        // Lepas WASD/Shift tidak langsung mengerem mati: kuda melambat realistis (Gallop -> Canter -> Trot -> Walk -> Berhenti)!
        const coastDecel = 1.65 + 0.45 * this.speed;
        const nextSpd = Math.max(0, this.speed - coastDecel * dt);
        if (nextSpd < 0.025) {
          this.vx = 0;
          this.vz = 0;
        } else {
          const scale = nextSpd / this.speed;
          this.vx *= scale;
          this.vz *= scale;
        }
      } else {
        this.vx = 0;
        this.vz = 0;
      }
    }

    // Poros Putar Kaki Belakang (*Equine Haunch-Pivot*) + Tarikan Poligon Tumpuan Kaki (*Hoof-Driven Body*):
    //  1) Saat berbelok tajam pada kecepatan rendah, kuda berputar mengelilingi kaki belakang (`pivotBack = 0.28m`),
    //     sehingga kaki belakang tetap tenang menjadi jangkar sementara dada & kaki depan melangkah memutar busur!
    //  2) Pusat badan ditarik halus ke rata-rata posisi aktual keempat kuku yang menapak tanah (`hoofCentroidPull`)!
    // Integrasi posisi murni searah vektor kecepatan `(vx, vz)` agar badan tidak menggeser menyamping terhadap kuku yang menapak:
    const isAirStep = this.specialState === 'jump';
    const stepRefY = isAirStep ? Math.max(this.groundY, this.airY) : this.groundY;
    const stepAllow = isAirStep ? 0.05 : MAX_HORSE_STEP_UP;
    this.terrain.refY = stepRefY;
    let nextX = this.x + this.vx * dt;
    let nextZ = this.z + this.vz * dt;

    const sn = Math.sin(this.heading);
    const cs = Math.cos(this.heading);
    const bodyColR = 0.39;

    // 1) Dada depan (+0.36m): tolak dinding padat (`solids`) & sisi vertikal platform tinggi (`BoxPrim` > +0.42m)
    const preColX = nextX;
    const preColZ = nextZ;
    const f1 = this.terrain.collideCircle(nextX + sn * 0.36, nextZ + cs * 0.36, bodyColR);
    const f2 = this.terrain.collideElevatedBoxes(f1.x, f1.z, bodyColR, stepRefY, stepAllow, undefined, 1.65);
    const frontHitDx = f2.x - (nextX + sn * 0.36);
    const frontHitDz = f2.z - (nextZ + cs * 0.36);
    nextX += frontHitDx;
    nextZ += frontHitDz;

    // 2) Pinggul belakang (-0.36m)
    const r1 = this.terrain.collideCircle(nextX - sn * 0.36, nextZ - cs * 0.36, bodyColR);
    const r2 = this.terrain.collideElevatedBoxes(r1.x, r1.z, bodyColR, stepRefY, stepAllow, undefined, 1.65);
    nextX += r2.x - (nextX - sn * 0.36);
    nextZ += r2.z - (nextZ - cs * 0.36);

    // 3) Pusat perut (0.0m)
    const c1 = this.terrain.collideCircle(nextX, nextZ, bodyColR);
    const c2 = this.terrain.collideElevatedBoxes(c1.x, c1.z, bodyColR, stepRefY, stepAllow, undefined, 1.65);
    nextX = c2.x;
    nextZ = c2.z;

    // Deteksi TABRAKAN KERAS DINDING / BANGUNAN SAAT BERLARI KENCANG (`>= 7.2 m/s` langsung menghantam tembok!) -> RAGDOLL KUDA!
    const pushDx = nextX - preColX;
    const pushDz = nextZ - preColZ;
    const pushMag = Math.hypot(pushDx, pushDz);
    if (pushMag > 0.015 && this.speed >= 7.2) {
      const nx = pushDx / pushMag;
      const nz = pushDz / pushMag;
      const impactIntoWall = -(this.vx * nx + this.vz * nz);
      if (impactIntoWall >= 6.8) {
        this.x = nextX;
        this.z = nextZ;
        this.triggerRagdoll(nx, nz);
        return;
      }
    }

    // Cek beda ketinggian tebing curam saat di darat (jangan naik tembok tinggi > 0.42m tanpa tangga!)
    const prevGround = this.terrain.heightAt(this.x, this.z, this.terrain.refY);
    const candGround = this.terrain.heightAt(nextX, nextZ, this.terrain.refY);
    if (this.specialState !== 'jump' && candGround - this.groundY > MAX_HORSE_STEP_UP) {
      nextX = this.x;
      nextZ = this.z;
      this.vx *= 0.25;
      this.vz *= 0.25;
    } else {
      this.x = nextX;
      this.z = nextZ;
    }

    const rawGroundHere = this.hoofGroundAt(this.x, this.z, this.terrain.refY);
    if (this.specialState === 'jump') {
      this.groundY = this.terrain.heightAt(this.x, this.z, this.terrain.refY);
    } else {
      // Ikuti perubahan ketinggian lereng tanpa tertinggal saat gallop.
      // Pertahankan peredaman undakan dan sisa selisih di awal lereng.
      const rise = rawGroundHere - prevGround;
      const followSlope = rise !== 0 && Math.abs(rise) < 0.1 && this.terrain.probeSurface(this.x, this.z, this.terrain.refY).isSmooth;
      this.groundY = lerp(this.groundY + (followSlope ? rise : 0), rawGroundHere, Math.min(1, dt * 22));
    }

    this.speed = Math.hypot(this.vx, this.vz);
    this.signedForwardSpeed = this.vx * Math.sin(this.heading) + this.vz * Math.cos(this.heading);

    // Hitung Percepatan Sentripetal Nyata (`F_c / m = a_x·leftX + a_z·leftZ`) yang dikerahkan tanah pada kuku kuda:
    const invDt = 1 / Math.max(dt, 1e-4);
    const worldAx = (this.vx - prevVx) * invDt;
    const worldAz = (this.vz - prevVz) * invDt;
    const rawCentripetalAccel =
      this.specialState === 'jump'
        ? 0
        : clamp(worldAx * cs - worldAz * sn, -13.5, 13.5);
    this.centripetalAccelS = lerp(this.centripetalAccelS, rawCentripetalAccel, Math.min(1, dt * 14));
    const curLatSlip = this.vx * cs - this.vz * sn;
    this.lateralSlipVelS = lerp(this.lateralSlipVelS, curLatSlip, Math.min(1, dt * 14));

    // Redaman Momentum Lari oleh Kaki Belakang (`momentumCollectS` = 0 pada Jalan Biasa `Walk`, aktif saat Lari Berbelok Tajam!):
    const rawLongAccel = (this.speed - this.prevSpeed) * invDt;
    this.longAccelS = lerp(this.longAccelS, clamp(rawLongAccel, -8, 8), Math.min(1, dt * 8));
    const decelRate = -rawLongAccel;
    this.prevSpeed = this.speed;
    const wantCollect =
      this.speed > 2.55
        ? clamp(
            smoothstep(3.8, 9.2, Math.abs(this.centripetalAccelS)) * 0.65 +
              smoothstep(2.0, 6.5, decelRate) * 0.55,
            0,
            1
          )
        : 0;
    this.momentumCollectS = lerp(this.momentumCollectS, wantCollect, Math.min(1, dt * 11));

    // Gestur kepala organik hidup saat diam (angguk-kibas ringan penuh wibawa setiap ~6.5 detik, TIDAK pernah nunduk mati!)
    if (this.speed < 0.06 && Math.abs(this.turnRate) < 0.08 && this.specialState === 'none') {
      this.idleGestureTimer -= dt;
      if (this.idleGestureTimer <= 0) {
        this.idleHeadTossEnv = 1.0;
        this.idleHeadTossSign = this.idleHeadTossSign > 0 ? -1 : 1;
        this.idleGestureTimer = (5.5 + ((Math.sin((this.simTime + this.idlePersona.tOff) * 1.9) * 0.5 + 0.5) * 3.2)) * this.idlePersona.tossEvery;
      }
    }
    this.idleHeadTossEnv = Math.max(0, this.idleHeadTossEnv - dt * 1.25);

    // Intensitas Western Sliding Stop (rem kencang menyeret kaki belakang + debu) vs rem sedang/lambat (sedikit debu):
    const wantSlideIntensity =
      this.slidingStopActive && this.signedForwardSpeed > 0.65
        ? clamp(smoothstep(0.65, 4.4, this.signedForwardSpeed), 0, 1)
        : 0;
    const wantNormalBrakeDust =
      !this.slidingStopActive && activeHardBrake && this.signedForwardSpeed > 1.35
        ? clamp(smoothstep(1.35, 3.8, this.signedForwardSpeed) * 0.45, 0, 0.45)
        : 0;
    this.slideBrakeIntensityS = lerp(this.slideBrakeIntensityS, wantSlideIntensity, Math.min(1, dt * 14));
    this.normalBrakeIntensityS = lerp(this.normalBrakeIntensityS, wantNormalBrakeDust, Math.min(1, dt * 12));

    const longBrakeSquat =
      this.signedForwardSpeed > 0.6 && decelRate > 2.0
        ? clamp((decelRate - 2.0) * 0.012 + (this.reinCtrlHeld ? 0.022 : 0), 0, 0.078)
        : 0;
    const slidingStopSquat = this.slideBrakeIntensityS * 0.132;
    const centripetalMomentumSquat = this.momentumCollectS * 0.044;
    const wantSquat = clamp(Math.max(longBrakeSquat, slidingStopSquat, centripetalMomentumSquat), 0, 0.135);
    this.brakeSquatS = lerp(this.brakeSquatS, wantSquat, Math.min(1, dt * 12));

    // Kemiringan tanjakan permukaan tanah di bawah dada depan vs pinggul belakang (gunakan `hoofGroundAt` agar anti-platform!)
    const frontGround = this.hoofGroundAt(this.x + sn * 0.36, this.z + cs * 0.36, this.groundY);
    const rearGround = this.hoofGroundAt(this.x - sn * 0.36, this.z - cs * 0.36, this.groundY);
    const rawSlopeDeg =
      Math.abs(frontGround - rearGround) < 0.85
        ? Math.atan2(frontGround - rearGround, 0.72) * RAD2DEG
        : 0;
    this.groundPitchDeg = clamp(rawSlopeDeg, -28, 28);
    this.slopePitchDegS = lerp(this.slopePitchDegS, this.groundPitchDeg, Math.min(1, dt * 12));

    // Lengkungan Tulang Belakang Kanan-Kiri (`spineBendDegS`) Proporsional Kecepatan + Antisipasi Kepala/Leher:
    const speedFlex =
      this.specialState === 'rear' || this.specialState === 'jump'
        ? 0
        : 1 - smoothstep(1.1, 6.8, this.speed);
    const maxSpineBendDeg = lerp(10.5, 26.5, speedFlex);
    const rawSpineWant = (headDiff * RAD2DEG * 0.40 + this.turnRate * 8.2) * (0.34 + 0.66 * speedFlex);
    const wantSpineBendDeg = clamp(rawSpineWant, -maxSpineBendDeg, maxSpineBendDeg);

    const wantNeckYaw = clamp(headDiff * RAD2DEG * 0.48 + this.turnRate * 6.2, -28, 28);
    const wantHeadYaw = clamp(headDiff * RAD2DEG * 0.32 + this.turnRate * 4.4, -20, 20);
    // Kemiringan Sentripetal Fisika Nyata (`tan(φ) = a_c / g`): CoM badan rebah ke DALAM belokan searah Gaya Sentripetal `F_c`!
    const centripetalRollDeg = -Math.atan2(this.centripetalAccelS, 9.81) * RAD2DEG * 0.62;
    const wantBankDeg = clamp(centripetalRollDeg, -15.5, 15.5);

    this.spineBendDegS = lerp(this.spineBendDegS, wantSpineBendDeg, Math.min(1, dt * 13.0));
    this.neckYawDegS = lerp(this.neckYawDegS, wantNeckYaw, Math.min(1, dt * 15.0));
    this.headYawDegS = lerp(this.headYawDegS, wantHeadYaw, Math.min(1, dt * 17.0));
    this.bodyRollDegS = lerp(this.bodyRollDegS, wantBankDeg, Math.min(1, dt * 12.0));
    this.mountRollDegS = lerp(this.mountRollDegS, this.mountRollDegTarget, Math.min(1, dt * 12));
    this.mountDipMS = lerp(this.mountDipMS, this.mountDipMTarget, Math.min(1, dt * 12));
    const neckBowRate = this.dismountNeckBowTarget > this.dismountNeckBowS ? 18 : 10;
    this.dismountNeckBowS = lerp(this.dismountNeckBowS, this.dismountNeckBowTarget, Math.min(1, dt * neckBowRate));
    this.mountRollDegTarget = 0;
    this.mountDipMTarget = 0;
    this.dismountNeckBowTarget = 0;

    // JANGAN PERNAH menundukkan leher permanen ke tanah seperti kuda mati! Kuda selalu berdiri tegak gagah & hidup!
    this.idleStillTimer = this.speed < 0.06 && Math.abs(this.turnRate) < 0.08 ? this.idleStillTimer + dt : 0;

    // 4. Cabang Aksi Spesial Rasional (`rear` | `jump_runup` | `jump_gather` | `jump_push` | `jump`) vs Gait Darat
    if (this.specialState === 'rear') {
      this.stepStandingRearUp(dt);
    } else if (this.specialState === 'jump_runup') {
      this.specialTimer += dt;
      this.stepGroundedPredictiveGaits(dt);
      if (this.specialTimer > 0.35 && this.speed < 0.55) {
        this.specialState = 'none';
        this.specialTimer = 0;
      } else if (this.speed >= 4.25 && this.specialTimer >= 0.36) {
        // Kecepatan lari sudah cukup -> kumpulkan kaki belakang ke titik tumpu pas (`jump_gather`)!
        this.preJumpSpeed = this.speed;
        this.specialState = 'jump_gather';
        this.specialTimer = 0;
      }
    } else if (this.specialState === 'jump_gather') {
      this.stepJumpGather(dt);
    } else if (this.specialState === 'jump_push') {
      this.stepJumpPushOff(dt);
    } else if (this.specialState === 'jump') {
      this.stepEquineJump(dt);
    } else if (this.specialState === 'jump_land') {
      this.stepJumpLandRoll(dt);
    } else {
      this.stepGroundedPredictiveGaits(dt);
    }

    this.writeCurrentSnapshot();
  }

  /* ─────────────────── AKSI 1: CAVALLINO RAMPANTE REAR-UP (SILUET BERDIRI ALA LOGO FERRARI!) ─────────────────── */
  private stepStandingRearUp(dt: number) {
    const DUR = 1.52;
    this.specialTimer += dt;
    const u = clamp(this.specialTimer / DUR, 0, 1);
    this.gaitLabel = 'rear';

    // Naik bertenaga (0..0.30), tahan gagah siluet Ferrari di puncak (0.30..0.75), lalu turun terkontrol (0.75..1.0)
    const env =
      u < 0.30
        ? smoothstep(0, 0.30, u)
        : u < 0.75
        ? 1.0 - 0.025 * Math.sin(((u - 0.30) / 0.45) * Math.PI)
        : 1.0 - smoothstep(0.75, 1.0, u);

    const sn = Math.sin(this.heading);
    const cs = Math.cos(this.heading);

    // Pastikan kedua kuku belakang tetap menapak kokoh 100% di tanah dengan lutut belakang (hock) menekuk atletis!
    for (const hi of [2, 3] as const) {
      this.hooves[hi].mode = 'stance';
      this.hooves[hi].y = this.hoofGroundAt(this.hooves[hi].x, this.hooves[hi].z, this.groundY);
      this.hooves[hi].pitchRad = 0;
    }

    // Kaki depan terangkat TINGGI & ASIMETRIS persis kuda jingkrak Logo Ferrari (*Cavallino Rampante*):
    //   • Kaki Depan Kiri (`FL`, i=0): diangkat TINGGI MELAMPAUI BAHU (~1.42m dari tanah!) menjulur gagah ke depan-atas!
    //   • Kaki Depan Kanan (`FR`, i=1): terangkat lebih rendah di bawahnya (~0.98m dari tanah, selisih ~44cm!) menekuk anggun!
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const rw = this.restHoofWorld(i);
      const wave = Math.sin(u * Math.PI * 2.6 + (i === 0 ? 0 : 2.1)) * 0.035;

      const peakLiftY = i === 0 ? 1.42 + wave : 0.98 - wave * 0.8;
      const peakFwdOffset = i === 0 ? 0.46 + wave * 0.4 : 0.28 - wave * 0.3;
      const inwardTuckX = -side * 0.032 * env;

      this.hooves[i].mode = env > 0.04 ? 'swing' : 'stance';
      this.hooves[i].x = rw.x + cs * inwardTuckX + sn * (peakFwdOffset * env);
      this.hooves[i].z = rw.z - sn * inwardTuckX + cs * (peakFwdOffset * env);
      this.hooves[i].y = this.groundY + peakLiftY * env;
      this.hooves[i].pitchRad = env * (i === 0 ? 0.42 : 0.95);
    }

    if (u >= 1) {
      this.specialState = 'none';
      this.specialTimer = 0;
      for (let i = 0; i < 4; i++) {
        const rw = this.restHoofWorld(i);
        this.hooves[i].mode = 'stance';
        this.hooves[i].x = rw.x;
        this.hooves[i].y = rw.y;
        this.hooves[i].z = rw.z;
        this.hooves[i].pitchRad = 0;
      }
    }
  }

  /* ─────────────────── AKSI 2A: ANCANG-ANCANG RESPONSIF (`jump_gather` — Meneruskan Langkah Gallop Asli Tanpa Langkah Kecil Buatan!) ─────────────────── */
  private stepJumpGather(dt: number) {
    this.specialTimer += dt;

    // Jalankan siklus Gallop asli apa adanya (0% langkah kecil buatan!) sambil merendahkan pinggul (`coil`) singkat:
    this.stepGroundedPredictiveGaits(dt);
    this.gaitLabel = 'gallop';

    const hlNearGround = this.hooves[2].y - this.groundY <= 0.085;
    const hrNearGround = this.hooves[3].y - this.groundY <= 0.085;
    const inHindGatherWindow =
      (this.phase >= 0.94 || this.phase <= 0.28) && (hlNearGround || hrNearGround);

    if ((inHindGatherWindow && this.specialTimer >= 0.11) || this.specialTimer >= 0.30) {
      const sn = Math.sin(this.heading);
      const cs = Math.cos(this.heading);
      for (const hi of [2, 3] as const) {
        if (this.hooves[hi].mode !== 'stance') {
          const rw = this.restHoofWorld(hi);
          const stag = hi === 2 ? 0.10 : 0.18;
          const safe = this.clampHoofXZAgainstObstacles(rw.x + sn * stag, rw.z + cs * stag, this.groundY, 0.12);
          this.hooves[hi].x = lerp(this.hooves[hi].x, safe.x, 0.35);
          this.hooves[hi].z = lerp(this.hooves[hi].z, safe.z, 0.35);
        }
        this.hooves[hi].mode = 'stance';
        this.hooves[hi].y = this.hoofGroundAt(this.hooves[hi].x, this.hooves[hi].z, this.groundY);
        this.hooves[hi].pitchRad = 0;
      }
      for (let i = 0; i < 2; i++) {
        this.pushStartFront[i].x = this.hooves[i].x;
        this.pushStartFront[i].y = this.hooves[i].y;
        this.pushStartFront[i].z = this.hooves[i].z;
        this.pushStartFront[i].pitchRad = this.hooves[i].pitchRad;
      }
      this.specialState = 'jump_push';
      this.specialTimer = 0;
      this.jumpPushProgress = 0;
    }
  }

  /* ─────────────────── AKSI 2B: TOLAKAN KAKI BELAKANG (`jump_push` — Kaki Depan Melipat Rapi di Dada & Badan Berdiri +27.5°!) ─────────────────── */
  private stepJumpPushOff(dt: number) {
    const PUSH_DUR = 0.17;
    this.specialTimer += dt;
    this.gaitLabel = 'jump';

    const sn = Math.sin(this.heading);
    const cs = Math.cos(this.heading);

    let minHindRelLong = Infinity;
    for (const hi of [2, 3] as const) {
      this.hooves[hi].mode = 'stance';
      this.hooves[hi].y = this.hoofGroundAt(this.hooves[hi].x, this.hooves[hi].z, this.groundY);
      this.hooves[hi].pitchRad = 0;
      const rw = this.restHoofWorld(hi);
      const rel = (this.hooves[hi].x - rw.x) * sn + (this.hooves[hi].z - rw.z) * cs;
      if (rel < minHindRelLong) minHindRelLong = rel;
    }

    const strokeU = clamp((0.20 - minHindRelLong) / 0.62, 0, 1);
    const u = clamp(Math.max(this.specialTimer / PUSH_DUR, strokeU), 0, 1);
    this.jumpPushProgress = u;

    // Kaki depan melipat kompak di bawah dada (`carpus` menekuk tajam atletis, TIDAK menggantung lurus kaku seperti tongkat!):
    const easeU = smoothstep(0, 1, u);
    for (let i = 0; i < 2; i++) {
      const rw = this.restHoofWorld(i);
      const tuckLift = i === 0 ? 0.66 : 0.60;
      const tuckLong = i === 0 ? -0.04 : 0.04;
      const targetX = rw.x + sn * tuckLong;
      const targetZ = rw.z + cs * tuckLong;
      const targetY = this.groundY + tuckLift;
      this.hooves[i].mode = 'swing';
      this.hooves[i].x = lerp(this.pushStartFront[i].x, targetX, easeU);
      this.hooves[i].z = lerp(this.pushStartFront[i].z, targetZ, easeU);
      this.hooves[i].y = lerp(this.pushStartFront[i].y, targetY, easeU);
      this.hooves[i].pitchRad = lerp(this.pushStartFront[i].pitchRad, 1.32, easeU);
    }

    if (u >= 1) {
      for (let i = 0; i < 4; i++) {
        const rw = this.restHoofWorld(i);
        this.airEntryHooves[i].relLong = (this.hooves[i].x - rw.x) * sn + (this.hooves[i].z - rw.z) * cs;
        this.airEntryHooves[i].y = this.hooves[i].y;
        this.airEntryHooves[i].pitchRad = this.hooves[i].pitchRad;
      }
      this.specialState = 'jump';
      this.specialTimer = 0;
      this.airY = this.groundY + 0.14;
      this.jumpApexY = this.airY;
      this.jumpLaunchVy = 4.55 + clamp(this.preJumpSpeed, 1.5, 16.5) * 0.17;
      this.airVy = this.jumpLaunchVy;
    }
  }

  /* ─────────────────── AKSI 2C: MELAYANG (`jump` — Busur Bascule Show-Jumper & Pitch Balistik Mulus C¹!) ─────────────────── */
  private stepEquineJump(dt: number) {
    this.specialTimer += dt;
    this.gaitLabel = 'jump';

    this.airVy -= GRAVITY * dt;
    this.airY += this.airVy * dt;
    if (this.airY > this.jumpApexY) this.jumpApexY = this.airY;

    const sn = Math.sin(this.heading);
    const cs = Math.cos(this.heading);
    const clearH = Math.max(0, this.airY - this.groundY);

    const totalAirSpan = this.jumpLaunchVy + Math.sqrt(this.jumpLaunchVy * this.jumpLaunchVy + 2 * GRAVITY * 0.14);
    const uAir = clamp((this.jumpLaunchVy - this.airVy) / Math.max(4.0, totalAirSpan), 0, 1);

    const entryBlend = smoothstep(0.0, 0.20, uAir);
    for (let i = 0; i < 4; i++) {
      const isFront = i < 2;
      const rw = this.restHoofWorld(i);
      const ent = this.airEntryHooves[i];

      if (isFront) {
        // 0.00..0.48: Kuku depan tetap terlipat tinggi di bawah dada (`relLong ~ -0.05..+0.03`, `y = airY + 0.54`)!
        // 0.48..0.98: Menjulur anggun ke depan-bawah menyambut tanah lebih dulu (`FL` lalu `FR`)!
        const reachOut = smoothstep(0.46, 0.96, uAir);
        const leadBias = i === 0 ? 0.0 : 0.13;
        const tuckedLong = i === 0 ? -0.05 : 0.03;
        const extendedLong = 0.28 + leadBias;
        const targetFwd = lerp(tuckedLong, extendedLong, reachOut);
        const reachFwd = lerp(ent.relLong, targetFwd, entryBlend);

        const tuckedY = this.airY + (i === 0 ? 0.56 : 0.50);
        const landReadyY = this.groundY + (i === 0 ? 0.05 : 0.12);
        const targetY = lerp(tuckedY, landReadyY, smoothstep(0.50, 0.98, uAir));

        this.hooves[i].mode = 'swing';
        this.hooves[i].x = rw.x + sn * reachFwd;
        this.hooves[i].z = rw.z + cs * reachFwd;
        this.hooves[i].y = lerp(ent.y, targetY, entryBlend);
        this.hooves[i].pitchRad = lerp(ent.pitchRad, lerp(1.32, -0.06, reachOut), entryBlend);
      } else {
        // 0.00..0.45: Merentang gagah di belakang croup (`-0.42m`), 0.45..1.00: mengayun maju ke bawah perut siap menyambung Gallop!
        const stagBias = i === 2 ? -0.05 : 0.05;
        const swingUnder = smoothstep(0.52, 1.0, uAir);
        const targetBack = lerp(-0.40 + stagBias, 0.06 + stagBias, swingUnder);
        const reachBack = lerp(ent.relLong, targetBack, entryBlend);
        const hindFold = Math.sin(clamp(uAir * 0.92, 0, 1) * Math.PI);
        const tuckLift = 0.22 + hindFold * 0.28;
        const targetY = Math.max(rw.y + 0.22, this.airY + Math.min(clearH * 0.92 + 0.16, tuckLift));

        this.hooves[i].mode = 'swing';
        this.hooves[i].x = rw.x + sn * reachBack;
        this.hooves[i].z = rw.z + cs * reachBack;
        this.hooves[i].y = lerp(ent.y, targetY, entryBlend);
        this.hooves[i].pitchRad = lerp(ent.pitchRad, lerp(0.95, 0.24, swingUnder), entryBlend);
      }
    }

    if (this.specialTimer > 0.14 && this.airY <= this.groundY + 0.14 && this.airVy <= 0) {
      const fallDist = Math.max(0, this.jumpApexY - this.groundY);
      if (fallDist >= 3.2) {
        this.triggerRagdoll(0, 0);
        return;
      }
      const archLift = Math.sin(uAir * Math.PI) * 0.05;
      const ballisticPitch = clamp(Math.atan2(this.airVy * 0.92, Math.max(3.8, this.preJumpSpeed)) * RAD2DEG, -20.0, 27.5);

      this.landEntryClearY = Math.max(0.04, this.airY - this.groundY + archLift);
      this.landEntryVy = this.airVy;
      this.landEntryPitchDeg = ballisticPitch;
      for (let i = 0; i < 4; i++) {
        this.landEntryHooves[i].x = this.hooves[i].x;
        this.landEntryHooves[i].y = this.hooves[i].y;
        this.landEntryHooves[i].z = this.hooves[i].z;
        this.landEntryHooves[i].pitchRad = this.hooves[i].pitchRad;
        this.landEntryHooves[i].landed = false;
      }

      this.specialState = 'jump_land';
      this.specialTimer = 0;
      this.jumpLandDipTimer = 0.40;
      this.brakeSquatS = 0;
    }
  }

  /* ─────────────────── AKSI 2D: PENDARATAN KAKI DEPAN -> VAULT -> LANGSUNG SAMBUNG GALLOP (0% Kaki Menumpuk!) ─────────────────── */
  private stepJumpLandRoll(dt: number) {
    const LAND_DUR = 0.23;
    this.specialTimer += dt;
    const u = clamp(this.specialTimer / LAND_DUR, 0, 1);
    this.gaitLabel = 'jump';
    this.airY = lerp(this.groundY + 0.135, this.groundY, smoothstep(0, 1, u));
    this.airVy = 0;
    this.brakeSquatS = 0;

    const sn = Math.sin(this.heading);
    const cs = Math.cos(this.heading);

    // Biomekanika Asli Pendaratan Lompat Kuda:
    //  • `FL` menapak (`u=0.08`) lalu `FR` menapak di depannya (`u=0.28`) meredam pendaratan.
    //  • Pada `u=0.72`, `FL` SUDAH MENGANGKAT KAKI lagi memulai ayunan Gallop berikutnya (sehingga keempat kaki TIDAK PERNAH menumpuk di tanah bersamaan!).
    //  • Sementara itu `HL` & `HR` melayang maju ke bawah perut dan baru menyentuh tanah tepat saat masuk kembali ke siklus Gallop (`phase = 0.00`)!
    const frontTouchU = [0.08, 0.28] as const;
    const frontLead = [0.24, 0.42] as const;

    for (let i = 0; i < 2; i++) {
      const h = this.hooves[i];
      const ent = this.landEntryHooves[i];
      const tu = frontTouchU[i];

      if (i === 0 && u >= 0.72) {
        // `FL` lepas landas lebih awal ke ayunan depan agar langkah langsung terbuka lebar!
        const sLift = (u - 0.72) / 0.28;
        const rwNow = this.restHoofWorld(0);
        h.mode = 'swing';
        h.swingT = sLift * 0.30;
        h.liftX = h.x;
        h.liftY = this.groundY;
        h.liftZ = h.z;
        h.liftBodyX = this.x;
        h.liftBodyZ = this.z;
        h.landX = rwNow.x + sn * 0.46;
        h.landZ = rwNow.z + cs * 0.46;
        h.landY = this.hoofGroundAt(h.landX, h.landZ, this.groundY);
        h.landBodyX = this.x + this.vx * 0.24;
        h.landBodyZ = this.z + this.vz * 0.24;
        h.x = lerp(h.x, rwNow.x - sn * 0.12, sLift * 0.35);
        h.z = lerp(h.z, rwNow.z - cs * 0.12, sLift * 0.35);
        h.y = this.groundY + Math.sin(sLift * Math.PI * 0.5) * 0.14;
        h.pitchRad = sLift * 0.52;
      } else if (u >= tu) {
        if (!ent.landed) {
          ent.landed = true;
          const rwNow = this.restHoofWorld(i);
          const safe = this.clampHoofXZAgainstObstacles(
            rwNow.x + sn * frontLead[i],
            rwNow.z + cs * frontLead[i],
            this.groundY,
            0.12
          );
          h.mode = 'stance';
          h.x = safe.x;
          h.z = safe.z;
          h.y = this.hoofGroundAt(safe.x, safe.z, this.groundY);
          h.pitchRad = 0;
          h.swingT = 0;
          h.stanceAge = 0;
          h.landLocked = false;
        } else {
          h.mode = 'stance';
          h.stanceAge += dt;
          h.y = this.hoofGroundAt(h.x, h.z, this.groundY);
          h.pitchRad = 0;
        }
      } else {
        const s = clamp(u / Math.max(0.04, tu), 0, 1);
        const remTime = (tu - u) * LAND_DUR;
        const futRest = this.restHoofWorld(i, this.x + this.vx * remTime, this.z + this.vz * remTime, this.heading);
        const safe = this.clampHoofXZAgainstObstacles(
          futRest.x + sn * frontLead[i],
          futRest.z + cs * frontLead[i],
          this.groundY,
          0.12
        );
        const uH = s * s * (3 - 2 * s);
        h.mode = 'swing';
        h.x = lerp(ent.x, safe.x, uH);
        h.z = lerp(ent.z, safe.z, uH);
        h.y = lerp(ent.y, this.hoofGroundAt(safe.x, safe.z, this.groundY), uH);
        h.pitchRad = lerp(ent.pitchRad, 0, uH);
      }
    }

    // Kaki belakang (`HL`, `HR`) melayang maju mulus ke bawah perut menyongsong strike Gallop (`phase = 0.00` & `0.11`)!
    for (const hi of [2, 3] as const) {
      const h = this.hooves[hi];
      const ent = this.landEntryHooves[hi];
      const rwNow = this.restHoofWorld(hi);
      const reachTarget = hi === 2 ? 0.36 : 0.24;
      const endClearY = hi === 2 ? 0.025 : 0.11;
      const uH = smoothstep(0, 1, u);
      const targetX = rwNow.x + sn * reachTarget;
      const targetZ = rwNow.z + cs * reachTarget;
      const targetGround = this.hoofGroundAt(targetX, targetZ, this.groundY);

      h.mode = 'swing';
      h.x = lerp(ent.x, targetX, uH);
      h.z = lerp(ent.z, targetZ, uH);
      h.y = lerp(ent.y, targetGround + endClearY, uH) + Math.sin(u * Math.PI) * 0.05;
      h.pitchRad = lerp(ent.pitchRad, hi === 2 ? 0.06 : 0.28, uH);
      h.liftX = ent.x;
      h.liftY = ent.y;
      h.liftZ = ent.z;
      h.liftBodyX = this.x - this.vx * LAND_DUR * 0.5;
      h.liftBodyZ = this.z - this.vz * LAND_DUR * 0.5;
      h.landX = targetX + this.vx * (hi === 2 ? 0.02 : 0.08);
      h.landZ = targetZ + this.vz * (hi === 2 ? 0.02 : 0.08);
      h.landY = targetGround;
      h.landBodyX = this.x + this.vx * (hi === 2 ? 0.02 : 0.08);
      h.landBodyZ = this.z + this.vz * (hi === 2 ? 0.02 : 0.08);
      h.swingT = hi === 2 ? 0.94 : 0.78;
      h.landLocked = true;
    }

    if (u >= 1) {
      this.specialState = 'none';
      this.specialTimer = 0;
      this.airY = this.groundY;
      this.airVy = 0;
      const keepSpd = Math.max(this.speed, this.preJumpSpeed);
      this.phase = 0.99;
      this.wasMovingCycle = true;
      this.wTrotS = smoothstep(2.65, 3.65, keepSpd);
      this.wCanterS = smoothstep(5.90, 7.10, keepSpd);
      this.wGallopS = smoothstep(10.40, 12.00, keepSpd);
    }
  }

  /* ─────────────────── SIKLUS UTAMA 4 GAIT KUDA: WALK <-> TROT/JOG <-> CANTER/LOPE <-> GALLOP ─────────────────── */
  private stepGroundedPredictiveGaits(dt: number) {
    const spd = this.speed;
    const isReversing = this.signedForwardSpeed < -0.05;
    const turningInPlace = spd < 0.08 && Math.abs(this.turnRate) > 0.25;
    const gaitRefSpd = this.jumpLandDipTimer > 0 ? Math.max(spd, this.preJumpSpeed) : spd;

    if (spd < 0.075 && !turningInPlace) {
      this.gaitLabel = 'idle';
    } else if (isReversing) {
      this.gaitLabel = 'back';
    } else if (gaitRefSpd < 2.85) {
      this.gaitLabel = 'walk';
    } else if (gaitRefSpd < 6.20) {
      this.gaitLabel = 'trot';
    } else if (gaitRefSpd < 10.90) {
      this.gaitLabel = 'canter';
    } else {
      this.gaitLabel = 'gallop';
    }

    const wantWTrot = isReversing ? 0 : smoothstep(2.65, 3.65, gaitRefSpd);
    const wantWCanter = isReversing ? 0 : smoothstep(5.90, 7.10, gaitRefSpd);
    const wantWGallop = isReversing ? 0 : smoothstep(10.40, 12.00, gaitRefSpd);
    const maxGaitSlew = (spd < 0.06 ? 2.8 : 2.6) * dt;
    this.wTrotS += clamp(wantWTrot - this.wTrotS, -maxGaitSlew, maxGaitSlew);
    this.wCanterS += clamp(wantWCanter - this.wCanterS, -maxGaitSlew, maxGaitSlew);
    this.wGallopS += clamp(wantWGallop - this.wGallopS, -maxGaitSlew, maxGaitSlew);

    // Lead Canter/Gallop mengikuti arah belok secara halus (belok kiri -> Left Lead, belok kanan/lurus -> Right Lead):
    const wantLeftLead = this.turnRate > 0.22 ? 1 : this.turnRate < -0.22 ? 0 : this.leftLeadS > 0.5 ? 1 : 0;
    this.leftLeadS += clamp(wantLeftLead - this.leftLeadS, -0.85 * dt, 0.85 * dt);

    const wTrot = this.wTrotS;
    const wCanter = this.wCanterS;
    const wGallop = this.wGallopS;
    const wRun = smoothstep(3.2, 8.8, gaitRefSpd);

    const lowSpdStrideScale = clamp(0.74 + 0.26 * (spd / 1.45), 0.74, 1.0);

    // Duty factor otentik kuda pacu (menjaga sapuan tapak <= 0.94m -> 0.0mm selip tanah bahkan pada Gallop 16.5 m/s ≈ 60 km/jam!):
    //  • Walk(0.62/0.61)      -> langkah tenang panjang ~1.11 Hz pada 1.50 m/s
    //  • Trot/Jog(0.34/0.33)  -> 2-beat diagonal pegas ringan ~1.40..2.20 Hz pada 3.6..5.8 m/s
    //  • Canter(0.24/0.23)    -> 3-beat cepat bertenaga ~1.80..2.65 Hz pada 6.8..10.5 m/s
    //  • Gallop(0.15/0.145)   -> 4-beat sprint kuda asli ~2.10..2.65 Hz pada 11.5..16.5 m/s (fase melayang jauh!)
    const dutyFront = isReversing
      ? 0.66
      : lerp(lerp(lerp(0.62, 0.34, wTrot), 0.24, wCanter), 0.150, wGallop);
    const dutyHind = isReversing
      ? 0.66
      : lerp(lerp(lerp(0.61, 0.33, wTrot), 0.23, wCanter), 0.145, wGallop);

    // Panjang sapuan tapak PENUH proporsional tungkai (`0.84m..0.94m`, 100% di dalam jangkauan IK -> 0.0mm selip tanah!):
    //  • Walk(0.84m -> stride 1.35m) · Trot(0.88m -> stride 2.59m) · Canter(0.91m -> stride 3.79m) · Gallop(0.94m -> stride 6.27m!)
    const collectSweepScale = lerp(1.0, 0.88, this.momentumCollectS);
    const desiredStanceSweep = isReversing
      ? 0.36
      : lerp(lerp(lerp(0.84 * lowSpdStrideScale, 0.88, wTrot), 0.91, wCanter), 0.94, wGallop) * collectSweepScale;
    // Move di Studio sering berangkat dari diam dan mengerem dalam beberapa langkah saja.
    // Pendekkan sapuan supaya kuku depan sempat lepas sebelum disusul kuku belakang.
    const naturalStrideLen = (desiredStanceSweep / dutyFront) * (this.preciseTarget ? 0.81 : 1);

    const freq =
      spd < 0.075 && !turningInPlace
        ? 0
        : isReversing
        ? clamp(spd / naturalStrideLen, 0.52, 1.15)
        : turningInPlace
        ? 0.76
        : this.preciseTarget
        ? clamp(spd / naturalStrideLen, 1.05, 3.15)
        : clamp(spd / naturalStrideLen, 0.55, 2.82);

    // Tinggi angkatan kuku PROPORSIONAL panjang kaki stickman (`0.65m`) agar ayunan lutut mengalir alami (0% lipatan kotak 90°!):
    //  • Walk: 7.4cm · Trot/Jog: 12.2cm · Canter: 14.8cm · Gallop: 18.0cm
    const organicWave = 1.0 + 0.03 * Math.sin(this.simTime * 2.1) + 0.02 * Math.cos(this.simTime * 3.7);
    const liftHeight = (isReversing
      ? 0.055
      : lerp(lerp(lerp(0.074 * clamp(0.78 + 0.22 * lowSpdStrideScale, 0.78, 1.0), 0.122, wTrot), 0.148, wCanter), 0.180, wGallop)) * organicWave;

    // Tumpuan Kaki Penghasil GAYA SENTRIPETAL (`Centripetal Force`, `F_c = m·a_c`):
    //  • Ketika kuda belok KIRI (`centripetalAccelS > 0`, CoM rebah ke KIRI/dalam `+leftAx`), keempat kuku mendarat sedikit di SISI LUAR (`-leftAx`)
    //    menahan momentum keluar lalu TERKUNCI 100% DI TANAH (`0.0mm` selip!) selama seluruh fase `stance`!
    const centripetalBraceLat = clamp(
      -(this.centripetalAccelS / 9.81) * 0.14 + this.lateralSlipVelS * 0.025,
      -0.085,
      0.085
    );
    const braceWideSpread = clamp((Math.abs(this.centripetalAccelS) / 9.81) * 0.020, 0, 0.020);

    let rawKickImpulse = 0;

    if (spd >= 0.075 || turningInPlace) {
      if (!this.wasMovingCycle) {
        this.wasMovingCycle = true;
        this.phase = isReversing ? 0.12 : this.preciseTarget ? 0.82 : 0.62;
      }

      const dirSign = isReversing ? -1 : 1;
      this.phase = (((this.phase + dirSign * freq * dt) % 1) + 1) % 1;

      const leftAxX = Math.cos(this.heading);
      const leftAxZ = -Math.sin(this.heading);

      // 100% WORLD-SPACE HOOF LOCKING saat gerak normal; KHUSUS Western Sliding Stop (`slideBrakeIntensityS > 0.28`):
      // kedua kaki belakang (`HL`, `HR`) menancap jauh ke depan di bawah perut & MENYERET TANAH meredam kecepatan tinggi,
      // sementara kedua kaki depan (`FL`, `FR`) melangkah ringan menjaga keseimbangan!
      const isHindSkidding = this.slideBrakeIntensityS > 0.28 && !isReversing && spd > 0.75;
      const snSkid = Math.sin(this.heading);
      const csSkid = Math.cos(this.heading);

      for (let i = 0; i < 4; i++) {
        const isFrontLeg = i < 2;
        if (isHindSkidding && !isFrontLeg) {
          const h = this.hooves[i];
          const rw = this.restHoofWorld(i);
          const sideSign = i === 2 ? 1 : -1;
          const skidFwd = (i === 2 ? 0.34 : 0.26) * this.slideBrakeIntensityS;
          const skidWide = sideSign * 0.025 * this.slideBrakeIntensityS;
          const tgtX = rw.x + snSkid * skidFwd + csSkid * skidWide;
          const tgtZ = rw.z + csSkid * skidFwd - snSkid * skidWide;
          const safeSkid = this.clampHoofXZAgainstObstacles(tgtX, tgtZ, this.groundY, 0.13);
          const blendRate = Math.min(1, dt * 16);
          h.mode = 'stance';
          h.x = lerp(h.x, safeSkid.x, blendRate);
          h.z = lerp(h.z, safeSkid.z, blendRate);
          h.y = this.hoofGroundAt(h.x, h.z, this.groundY);
          // Tumit menancap dalam & ujung kuku agak mendongak menyeret tanah!
          h.pitchRad = -0.28 * this.slideBrakeIntensityS;
          h.swingT = 0;
          h.stanceAge = 0.2;
          h.landLocked = false;
          continue;
        }
        const sideSign = i % 2 === 0 ? 1 : -1;
        const legBraceLat = centripetalBraceLat + sideSign * braceWideSpread;
        const legDuty = isFrontLeg ? dutyFront : dutyHind;
        const stanceDuration = legDuty / Math.max(0.5, freq);
        const swingDuration = (1 - legDuty) / Math.max(0.5, freq);

        const canterStrike = lerp(STRIKE_CANTER_R[i], STRIKE_CANTER_L[i], this.leftLeadS);
        const gallopStrike = lerp(STRIKE_GALLOP_R[i], STRIKE_GALLOP_L[i], this.leftLeadS);
        const strikeTime = lerp(lerp(lerp(STRIKE_WALK[i], STRIKE_TROT[i], wTrot), canterStrike, wCanter), gallopStrike, wGallop);
        const legPhase = (((this.phase - strikeTime) % 1) + 1) % 1;
        const h = this.hooves[i];

        const curRest = this.restHoofWorld(i);
        const relDx = h.x - curRest.x;
        const relDz = h.z - curRest.z;
        const relLat = relDx * leftAxX + relDz * leftAxZ;
        const relHorizDist = Math.hypot(relDx, relDz);

        const inStanceWindow = legPhase < legDuty;
        const remToStrike = 1 - legPhase;

        const maxProtractLeg = isReversing
          ? 0.20
          : isFrontLeg
          ? lerp(lerp(lerp(0.42, 0.44, wTrot), 0.46, wCanter), 0.49, wGallop)
          : lerp(lerp(lerp(0.43, 0.45, wTrot), 0.47, wCanter), 0.50, wGallop);
        const leadRatio = isReversing
          ? 0.50
          : isFrontLeg
          ? lerp(0.50, 0.48, wGallop)
          : lerp(0.51, 0.47, wRun);

        // Proyeksi busur pendaratan akurat ke titik tengah `stance` agar kuku yang terkunci mati di tanah tepat melewati bawah bahu/pinggul:
        const predictBodyAt = (dtAhead: number) => {
          const clampedYawDelta = clamp(this.turnRate * dtAhead, -0.32, 0.32);
          const yawT = wrapAngle(this.heading + clampedYawDelta);
          const midYaw = wrapAngle(this.heading + clampedYawDelta * 0.5);
          const headVx = (isReversing ? -spd : spd) * Math.sin(midYaw);
          const headVz = (isReversing ? -spd : spd) * Math.cos(midYaw);
          const effVx = lerp(this.vx, headVx, 0.65);
          const effVz = lerp(this.vz, headVz, 0.65);
          return {
            cx: this.x + effVx * dtAhead,
            cz: this.z + effVz * dtAhead,
            yaw: yawT,
          };
        };

        const updatePredictiveLanding = (sProg: number) => {
          if (sProg >= 0.78) {
            h.landLocked = true;
          }
          if (h.landLocked) return;
          const remSwing = (1 - sProg) * swingDuration;
          const tdBody = predictBodyAt(remSwing);
          const midLookahead = Math.min(0.32, 0.48 * stanceDuration);
          const midBody = predictBodyAt(remSwing + midLookahead);

          const landingY = this.predictedGroundAt(midBody.cx, midBody.cz);
          const midRest = this.restHoofWorld(i, midBody.cx, midBody.cz, midBody.yaw, this.spineBendDegS, landingY);
          const midFwdX = isReversing ? -Math.sin(midBody.yaw) : Math.sin(midBody.yaw);
          const midFwdZ = isReversing ? -Math.cos(midBody.yaw) : Math.cos(midBody.yaw);
          const midLeftX = Math.cos(midBody.yaw);
          const midLeftZ = -Math.sin(midBody.yaw);

          const usedFrac = stanceDuration > 1e-4 ? midLookahead / stanceDuration : 0.48;
          const extraProtract = turningInPlace
            ? 0
            : clamp((leadRatio - usedFrac) * spd * stanceDuration, -0.04, maxProtractLeg * 0.56);

          // Kuku mendarat pada titik pijakan penghasil Gaya Sentripetal (`legBraceLat`) lalu mengunci 100% di tanah:
          const candX = midRest.x + midFwdX * extraProtract + midLeftX * legBraceLat;
          const candZ = midRest.z + midFwdZ * extraProtract + midLeftZ * legBraceLat;

          const safeLand = this.clampHoofXZAgainstObstacles(candX, candZ, landingY, 0.14);
          this.terrain.refY = this.groundY;
          h.landX = safeLand.x;
          h.landZ = safeLand.z;
          h.landY = this.hoofGroundAt(h.landX, h.landZ, landingY);
          h.landBodyX = tdBody.cx;
          h.landBodyZ = tdBody.cz;
        };

        if (h.mode === 'stance') {
          h.stanceAge += dt;
          const scheduledLiftoff = !inStanceWindow && remToStrike >= 0.16 && h.stanceAge >= 0.08;
          // Pengaman regangan ekstrem khusus saat berlari & banting balik mendadak (TIDAK pernah memicu di jalan biasa `Walk`!):
          const runningOverstretch =
            spd > 2.65 &&
            h.stanceAge >= 0.085 &&
            (relHorizDist > 0.54 || Math.abs(relLat) > 0.26) &&
            this.hooves[i ^ 1].mode === 'stance';

          const trailing = this.preciseTarget && spd > 2.3 && relDx * snSkid + relDz * csSkid < -0.4;
          if (scheduledLiftoff || runningOverstretch || trailing) {
            h.mode = 'swing';
            h.isStepFix = false;
            h.liftX = h.x;
            h.liftY = h.y;
            h.liftZ = h.z;
            h.liftBodyX = this.x;
            h.liftBodyZ = this.z;
            h.swingT = 0;
            h.swingStartPhase = legPhase;
            h.swingPhaseSpan = Math.max(0.16, remToStrike);
            h.stanceAge = 0;
            h.landLocked = false;
            updatePredictiveLanding(0);
          } else {
            // 100% TERKUNCI DI TANAH (`h.x`, `h.z` TIDAK BERGESER 0.000 mm!):
            h.y = this.hoofGroundAt(h.x, h.z, this.groundY);
            h.pitchRad = 0;
            if (!isFrontLeg && !isReversing && legPhase > legDuty * 0.42 && legPhase < legDuty) {
              const uPush = (legPhase - legDuty * 0.42) / Math.max(0.05, legDuty * 0.58);
              rawKickImpulse = Math.max(rawKickImpulse, Math.sin(uPush * Math.PI) * wRun);
            }
          }
        } else {
          const effFreq = Math.max(0.45, freq);
          const baseRate = 1 / Math.max(0.14, swingDuration);
          const remPhaseToBeat = inStanceWindow ? 0 : remToStrike;
          const remTimeToBeat = remPhaseToBeat / effFreq;
          const homingRate = remTimeToBeat > dt ? (1 - h.swingT) / remTimeToBeat : baseRate * 1.45;
          const rate = clamp(homingRate, baseRate * 0.65, baseRate * 1.50);
          const s = Math.min(1, h.swingT + rate * dt);
          h.swingT = s;

          if (s >= 0.995) {
            h.mode = 'stance';
            h.isStepFix = false;
            h.x = h.landX;
            h.z = h.landZ;
            h.y = this.hoofGroundAt(h.x, h.z, this.groundY);
            h.pitchRad = 0;
            h.swingT = 0;
            h.stanceAge = 0;
            h.landLocked = false;
          } else {
            updatePredictiveLanding(s);

            const smoothS = 0.35 * s + 0.65 * s * s * (3 - 2 * s);
            const sDelayed = Math.pow(s, 1.16);
            const hindFollowThroughS = sDelayed * sDelayed * (3 - 2 * sDelayed);
            const uLeg = isFrontLeg || isReversing ? smoothS : lerp(smoothS, hindFollowThroughS, wRun);

            const dBodyX = h.landBodyX - h.liftBodyX;
            const dBodyZ = h.landBodyZ - h.liftBodyZ;
            const dLegX = (h.landX - h.liftX) - dBodyX;
            const dLegZ = (h.landZ - h.liftZ) - dBodyZ;

            h.x = h.liftX + s * dBodyX + uLeg * dLegX;
            h.z = h.liftZ + s * dBodyZ + uLeg * dLegZ;

            // Koridor ayunan halus berbasis `sin(s·π)` (nol di lepas landas & nol di mendarat -> 0.0mm loncatan!):
            const midArcEnv = Math.sin(s * Math.PI);
            const swingLatFromRest = (h.x - curRest.x) * leftAxX + (h.z - curRest.z) * leftAxZ;
            const swingLatErr = swingLatFromRest - legBraceLat;
            if (Math.abs(swingLatErr) > 0.085) {
              const corr = (swingLatErr - Math.sign(swingLatErr) * 0.085) * midArcEnv;
              h.x -= leftAxX * corr;
              h.z -= leftAxZ * corr;
            }

            const arcPow = isFrontLeg || isReversing ? 0.96 : lerp(0.92, 0.84, wRun);
            const bell = Math.sin(Math.pow(s, arcPow) * Math.PI);
            const legLift = liftHeight * (isFrontLeg || isReversing ? 1.0 : lerp(0.95, 1.15, wRun));
            const midGround = this.hoofGroundAt(h.x, h.z, this.groundY);
            // Pada lereng satu ayunan gallop bisa melintasi kenaikan >1 m.
            // Ukur angkatan dari tanah di bawah kuku. Sisakan tambahan hanya
            // untuk undakan, termasuk saat menyeberangi ujung ramp ke dek.
            const rise = h.landY - h.liftY;
            const onSlope = Math.abs(rise) > 0.005 && (
              this.terrain.probeSurface(h.liftX, h.liftZ, h.liftY).isSmooth ||
              this.terrain.probeSurface(h.landX, h.landZ, h.landY).isSmooth
            );
            const step = onSlope ? 0 : clamp(rise, 0, MAX_HORSE_STEP_UP);
            const groundLineY = onSlope ? midGround : lerp(h.liftY, h.landY, s);
            h.y = Math.max(groundLineY + bell * (legLift + step * 0.55), midGround + 0.02 * bell);

            const foldPow = isFrontLeg || isReversing ? 0.78 : lerp(0.75, 0.65, wRun);
            const foldBell = Math.sin(Math.pow(s, foldPow) * Math.PI) * (1 - smoothstep(0.72, 1.0, s));
            const maxFetlockFlick = isFrontLeg ? lerp(0.28, 0.52, wRun) : lerp(0.26, 0.62, wRun);
            h.pitchRad = foldBell * maxFetlockFlick;
          }
        }
      }
    } else {
      this.wasMovingCycle = false;
      // ── BERHENTI MANTAP SETELAH INERSIA HABIS (Kaki mendarat berat alami, bebas naik platform tinggi!) ──
      let activeSwings = 0;
      for (let i = 0; i < 4; i++) if (this.hooves[i].mode === 'swing') activeSwings++;

      for (let i = 0; i < 4; i++) {
        const h = this.hooves[i];
        const rw = this.restHoofWorld(i);

        if (h.mode === 'swing') {
          const dur = h.isStepFix ? h.stepFixDur : 0.20;
          h.swingT = Math.min(1, h.swingT + dt / dur);
          h.landX = rw.x;
          h.landZ = rw.z;
          h.landY = rw.y;
          const s = h.swingT;
          const uH = s * s * (3 - 2 * s);
          h.x = lerp(h.liftX, h.landX, uH);
          h.z = lerp(h.liftZ, h.landZ, uH);
          h.y = lerp(h.liftY, h.landY, uH) + Math.sin(s * Math.PI) * 0.065;
          h.pitchRad = Math.sin(s * Math.PI) * 0.20;
            if (h.swingT >= 1) {
              h.mode = 'stance';
              h.x = rw.x;
              h.y = rw.y;
              h.z = rw.z;
              h.pitchRad = 0;
              h.stanceAge = 0.2;
              h.isStepFix = false;
              activeSwings--;
            }
          } else {
            h.stanceAge += dt;
            h.y = this.hoofGroundAt(h.x, h.z, this.groundY);
            h.pitchRad = 0;
            // Kaki yang sudah menapak nyaman (< 21 cm dari bahu/pinggul) tetap diam mantap; hanya koreksi bila teregang jauh!
            const err = Math.hypot(rw.x - h.x, rw.z - h.z);
            const latErr = Math.abs((h.x - rw.x) * Math.cos(this.heading) - (h.z - rw.z) * Math.sin(this.heading));
            if ((err > 0.19 || latErr > 0.105) && activeSwings < 2 && h.stanceAge >= 0.10) {
              const sibling = i ^ 1;
              if (this.hooves[sibling].mode === 'stance') {
                h.mode = 'swing';
                h.isStepFix = true;
                h.stepFixDur = 0.20;
                h.swingT = 0;
                h.stanceAge = 0;
                h.liftX = h.x;
                h.liftY = h.y;
                h.liftZ = h.z;
                h.landX = rw.x;
                h.landY = rw.y;
                h.landZ = rw.z;
                activeSwings++;
              }
            }
          }
        }
      }

      this.hindKickPulse = lerp(this.hindKickPulse, rawKickImpulse, Math.min(1, dt * 18));
    }

  /* ─────────────────── KOMPOSISI SNAPSHOT POSTUR BADAN, LEHER, KEPALA & EKOR ─────────────────── */
  private writeCurrentSnapshot() {
    const s = this.curSnap;
    const spd = this.speed;
    const wWalk = smoothstep(0.12, 0.75, spd);
    const wTrot = smoothstep(2.65, 3.65, spd);
    const wCanter = smoothstep(5.90, 7.10, spd);
    const wGallop = smoothstep(10.40, 12.00, spd);
    const tau = Math.PI * 2;

    s.x = this.x;
    s.z = this.z;
    s.groundY = this.groundY;
    s.heading = this.heading;
    s.spineBendDeg = this.spineBendDegS;

    if (this.specialState === 'rear') {
      const u = clamp(this.specialTimer / 1.52, 0, 1);
      const env =
        u < 0.30
          ? smoothstep(0, 0.30, u)
          : u < 0.75
          ? 1.0 - 0.025 * Math.sin(((u - 0.30) / 0.45) * Math.PI)
          : 1.0 - smoothstep(0.75, 1.0, u);
      s.barrelY = this.groundY + HORSE_DIM.barrelCenterY + env * 0.085;
      s.bodyPitchDeg = this.slopePitchDegS + env * 50;
      s.bodyRollDeg = 0;
      s.spineBendDeg = 0;
      s.neckPitchDeg = 32 - env * 18;
      s.neckYawDeg = Math.sin(u * Math.PI * 2) * 3.0 * env;
      s.headPitchDeg = env * 20;
      s.headYawDeg = 0;
      s.headRollDeg = 0;
      s.earPerkDeg = 8 * env;
      s.tailLiftDeg = 6 - env * 28;
      s.tailSwishDeg = Math.sin(u * Math.PI * 2.5) * 8 * env;
      s.stirrupSwingRad = env * 0.58;
    } else if (this.specialState === 'jump_gather') {
      // Fase 1 Ancang-Ancang Mulus: menyatu dengan ayunan Gallop asli sambil mengumpulkan pegas pinggul di bawah perut!
      const u = clamp(this.specialTimer / 0.22, 0, 1);
      const easeGather = u * u * (3 - 2 * u);
      const gallopBob = Math.sin((this.phase - 0.12) * tau) * 0.052;
      const gallopPitchWave = Math.sin((this.phase + 0.08) * tau) * 6.4;
      s.barrelY = this.groundY + HORSE_DIM.barrelCenterY + lerp(gallopBob, -0.068, easeGather);
      s.bodyPitchDeg = this.slopePitchDegS + lerp(gallopPitchWave, -4.5, easeGather);
      s.bodyRollDeg = this.bodyRollDegS * lerp(1.0, 0.4, easeGather);
      s.neckPitchDeg = lerp(43, 52, easeGather);
      s.neckYawDeg = this.neckYawDegS * lerp(1.0, 0.4, easeGather);
      s.headPitchDeg = lerp(10, 3, easeGather);
      s.headYawDeg = this.headYawDegS * lerp(1.0, 0.4, easeGather);
      s.headRollDeg = 0;
      s.earPerkDeg = -8;
      s.tailLiftDeg = 38;
      s.tailSwishDeg = 0;
      s.stirrupSwingRad = 0.28;
    } else if (this.specialState === 'jump_push') {
      // Fase 2 Tolakan Kaki Belakang: badan kuda SEDIKIT BERDIRI (+27.5°) selaras dengan ekstensi dorong kaki belakang!
      const easeU = smoothstep(0, 1, this.jumpPushProgress);
      s.barrelY = this.groundY + HORSE_DIM.barrelCenterY + lerp(-0.072, 0.13, easeU);
      s.bodyPitchDeg = this.slopePitchDegS + lerp(-4.5, 27.5, easeU);
      s.bodyRollDeg = this.bodyRollDegS * 0.3;
      s.spineBendDeg = this.spineBendDegS * 0.3;
      s.neckPitchDeg = lerp(52, 26, easeU);
      s.neckYawDeg = this.neckYawDegS * 0.3;
      s.headPitchDeg = lerp(2, 16, easeU);
      s.headYawDeg = this.headYawDegS * 0.3;
      s.headRollDeg = 0;
      s.earPerkDeg = -10;
      s.tailLiftDeg = 42;
      s.tailSwishDeg = 0;
      s.stirrupSwingRad = lerp(0.24, 0.48, easeU);
    } else if (this.specialState === 'jump') {
      // Fase 3 Melayang: Pitch Balistik C¹ Mulus (`atan2(vy, vx)` -> +27.5° lepas landas, 0° puncak, -19° menukik mendarat)!
      const totalAirSpan = this.jumpLaunchVy + Math.sqrt(this.jumpLaunchVy * this.jumpLaunchVy + 2 * GRAVITY * 0.14);
      const uAir = clamp((this.jumpLaunchVy - this.airVy) / Math.max(4.0, totalAirSpan), 0, 1);
      const basculePitch = clamp(
        Math.atan2(this.airVy * 0.92, Math.max(3.8, this.preJumpSpeed)) * RAD2DEG,
        -20.0,
        27.5
      );
      const archLift = Math.sin(uAir * Math.PI) * 0.05;
      s.barrelY = this.airY + HORSE_DIM.barrelCenterY + archLift;
      s.bodyPitchDeg = this.slopePitchDegS + basculePitch;
      s.bodyRollDeg = this.bodyRollDegS * 0.35;
      s.spineBendDeg = this.spineBendDegS * 0.25;
      s.neckPitchDeg = 28 + Math.sin(uAir * Math.PI) * 22;
      s.neckYawDeg = this.neckYawDegS * 0.4;
      s.headPitchDeg = lerp(16, -6, uAir);
      s.headYawDeg = this.headYawDegS * 0.4;
      s.headRollDeg = 0;
      s.earPerkDeg = -8;
      s.tailLiftDeg = 44 - uAir * 12;
      s.tailSwishDeg = 0;
      s.stirrupSwingRad = 0.44 * Math.sin(uAir * Math.PI) + 0.14;
    } else if (this.specialState === 'jump_land') {
      // Fase 4 Pendaratan Berurutan Mulus (`jump_land`):
      // Spline Cubic Hermite C¹ menyambung kecepatan turun udara (`landEntryVy`) ke pegas kaki depan tanpa lonjakan percepatan (0 hentakan!)
      const LAND_DUR = 0.27;
      const u = clamp(this.specialTimer / LAND_DUR, 0, 1);
      const u2 = u * u;
      const u3 = u2 * u;
      const sEase = smoothstep(0, 1, u);
      const endGallopBob = wWalk * lerp(lerp(0, 0.01, wTrot), Math.sin((0.23 - 0.12) * tau) * 0.052, wGallop);
      const endGallopPitch = wWalk * lerp(lerp(0, 0.8, wTrot), Math.sin((0.23 + 0.08) * tau) * 6.4, wGallop);

      const p0 = this.landEntryClearY;
      const m0 = clamp(this.landEntryVy, -3.5, -1.0) * LAND_DUR;
      const p1 = endGallopBob;
      const m1 = 0.22 * LAND_DUR;
      const plushCushionY =
        (2 * u3 - 3 * u2 + 1) * p0 +
        (u3 - 2 * u2 + u) * m0 +
        (-2 * u3 + 3 * u2) * p1 +
        (u3 - u2) * m1;
      s.barrelY = this.groundY + HORSE_DIM.barrelCenterY + plushCushionY;
      s.bodyPitchDeg = this.slopePitchDegS + lerp(this.landEntryPitchDeg, endGallopPitch, sEase);
      s.bodyRollDeg = this.bodyRollDegS * 0.5;
      s.spineBendDeg = this.spineBendDegS * 0.5;
      s.neckPitchDeg = lerp(31, 41, sEase) + Math.sin(u * Math.PI) * 7.5;
      s.neckYawDeg = this.neckYawDegS * 0.6;
      s.headPitchDeg = lerp(-6, 8, sEase);
      s.headYawDeg = this.headYawDegS * 0.6;
      s.headRollDeg = 0;
      s.earPerkDeg = lerp(-8, -5, sEase);
      s.tailLiftDeg = lerp(32, 39, sEase);
      s.tailSwishDeg = 0;
      s.stirrupSwingRad = lerp(0.18, 0.08, sEase);
    } else {
      // Variasi organik hidup non-monoton (pernapasan dada, toleh rasa ingin tahu, kibas kepala sesekali, & respon pacu/rem!)
      const tSim = this.simTime;
      // jam idle milik kuda ini (offset & tempo persona) → gerak diam tiap kuda tidak serempak
      const IP = this.idlePersona;
      const tIdle = (tSim + IP.tOff) * IP.rate;
      const breath = Math.sin(tIdle * 1.85) + 0.28 * Math.sin(tIdle * 0.72);
      const organicMod = 1.0 + 0.06 * Math.sin(tIdle * 1.43) + 0.04 * Math.cos(tIdle * 2.67);
      const accelSurge = clamp(this.longAccelS / 4.2, -1.0, 1.0);
      const tossWave =
        this.idleHeadTossEnv > 0
          ? Math.sin(this.idleHeadTossEnv * Math.PI) * Math.sin(this.idleHeadTossEnv * Math.PI * 2.5)
          : 0;
      const idleFactor = 1 - wWalk;

      const walkBob = Math.sin(this.phase * tau * 2) * 0.008 * organicMod;
      // FISIKA PEGAS TROT / JOG HALUS & ELEGAN (TIDAK menekuk lutut depan saat menapak, HANYA memantul naik ringan +3.7cm saat fase melayang!):
      //  • `phase ≈ 0.16 / 0.66` (tengah menapak diagonal): `-0.5 cm` (kaki depan menapak tegak lurus kuat!)
      //  • `phase ≈ 0.42 / 0.92` (fase melayang 4 kaki bebas tanah): `+3.7 cm` (pantulan ringan melayang "sedikit lompat" khas Jog/Trot!)
      const trotSpring = 0.5 - 0.5 * Math.sin((this.phase - 0.04) * tau * 2);
      const trotBob = (Math.pow(trotSpring, 1.35) * 0.042 - 0.005) * organicMod;
      const canterSpring = 0.5 + 0.5 * Math.sin((this.phase - 0.08) * tau);
      const canterBob = (canterSpring * 0.044 - 0.007) * organicMod;
      const gallopSpring = 0.5 + 0.5 * Math.sin((this.phase - 0.12) * tau);
      const gallopBob = (gallopSpring * 0.056 - 0.008) * organicMod;
      const bobY =
        wWalk * lerp(lerp(lerp(walkBob, trotBob, wTrot), canterBob, wCanter), gallopBob, wGallop) +
        this.hindKickPulse * 0.012 +
        idleFactor * breath * 0.004;

      const gallopPitchWave = Math.sin((this.phase + 0.08) * tau) * 6.2 * organicMod - this.hindKickPulse * 1.2;
      const canterPitchWave = Math.sin((this.phase + 0.05) * tau) * 4.6 * organicMod - this.hindKickPulse * 0.9;
      // Saat Trot/Jog: badan tetap tegap rata & ringan dengan sedikit angkatan dada (+1.3°) saat melayang!
      const trotPitchWave = (trotSpring - 0.4) * 2.2;
      const stopRearPitch = this.jumpLandDipTimer > 0 ? 0 : this.brakeSquatS * 95;
      const accelDrivePitch = clamp(-accelSurge * 2.4, -2.4, 3.0);

      // Ruang tekuk saat menerima beban, juga mengimbangi kemiringan badan di lereng.
      const compression = wWalk * (0.038 + 0.028 * wCanter) + 0.78 * (1 - Math.cos(this.slopePitchDegS / RAD2DEG));
      s.barrelY = this.groundY + HORSE_DIM.barrelCenterY + bobY - Math.max(this.brakeSquatS, compression) - this.mountDipMS;
      s.bodyPitchDeg =
        this.slopePitchDegS +
        wWalk *
          lerp(
            lerp(lerp(0.4 * Math.sin(this.phase * tau * 2), trotPitchWave, wTrot), canterPitchWave, wCanter),
            gallopPitchWave,
            wGallop
          ) +
        stopRearPitch +
        accelDrivePitch;
      s.bodyRollDeg =
        this.bodyRollDegS +
        this.mountRollDegS +
        wWalk * (1 - wGallop) * Math.sin(this.phase * tau) * 1.2 +
        idleFactor * (Math.sin(tIdle * 0.53) * 0.65 + IP.rollBias);

      // Postur Kepala & Leher Gagah Hidup (TIDAK PERNAH nunduk mati! Dinamis mengikuti pacu, rem, belok, & rasa ingin tahu!):
      const baseNeck = clamp(
        lerp(lerp(lerp(lerp(22, 26, wWalk), 21, wTrot), 30, wCanter), 39, wGallop) +
          Math.max(0, accelSurge) * 3.8 -
          Math.max(0, -accelSurge) * 3.5 -
          this.brakeSquatS * 110 -
          this.reinPullBlendS * 7.5,
        16,
        44
      );
      const walkNod = Math.sin((this.phase - 0.15) * tau * 2) * 3.0 * organicMod;
      // Pada Trot/Jog, leher tegap elastis memantul halus (±2.2°) mengikuti irama lompatan ringan!
      const trotNod = Math.sin((this.phase - 0.06) * tau * 2) * 2.2 * organicMod;
      const canterScoop = -Math.sin((this.phase + 0.04) * tau) * 4.8 * organicMod;
      const gallopScoop = -Math.sin((this.phase + 0.05) * tau) * 6.5 * organicMod;
      const neckWave = wWalk * lerp(lerp(lerp(walkNod, trotNod, wTrot), canterScoop, wCanter), gallopScoop, wGallop);

      const idleLookYaw =
        idleFactor * ((Math.sin(tIdle * 0.43) * 10.5 + Math.sin(tIdle * 1.13) * 4.5) * IP.lookAmp + IP.lookBias + tossWave * 9.0 * this.idleHeadTossSign);
      const walkLookYaw = wWalk * (1 - wTrot) * Math.sin(tIdle * 0.58) * 3.2;
      s.neckPitchDeg = baseNeck + neckWave + idleFactor * (breath * 1.1 - Math.abs(tossWave) * 4.8) + this.dismountNeckBowS;
      s.neckYawDeg = this.neckYawDegS + idleLookYaw + walkLookYaw;

      const activeHeadPitch =
        lerp(
          9.5 + breath * 1.2 + tossWave * 5.5,
          lerp(
            lerp(walkNod * 0.80 + 6.0, 8.2, wTrot),
            lerp(10.5 - canterScoop * 0.45, 14.5 - gallopScoop * 0.60, wGallop),
            wCanter
          ),
          wWalk
        ) +
        Math.max(0, accelSurge) * 3.2 -
        this.reinPullBlendS * 10 -
        this.dismountNeckBowS * 0.35;
      s.headPitchDeg = activeHeadPitch;
      s.headYawDeg = this.headYawDegS + idleLookYaw * 0.65 + walkLookYaw * 0.5;
      s.headRollDeg = clamp(-this.neckYawDegS * 0.14 + idleFactor * Math.sin(tIdle * 0.71) * 3.8 + tossWave * 5.5 * this.idleHeadTossSign, -9, 9);

      // Menjulurkan kepala ke makanan di tangan orang: leher menoleh & memanjang ke depan, moncong maju
      const rdt = clamp(tSim - this.reachLastT, 0, 0.1);
      this.reachLastT = tSim;
      this.reachS = clamp(this.reachS + (this.reach ? rdt / 0.8 : -rdt / 1.1), 0, 1);
      if (this.reach) {
        let yaw = ((Math.atan2(this.reach.x - this.x, this.reach.z - this.z) - this.heading) * 180) / Math.PI;
        yaw = ((((yaw + 540) % 360) + 360) % 360) - 180;
        this.reachYawHold = clamp(yaw, -40, 40);
      }
      if (this.reachS > 0.001) {
        const e = this.reachS * this.reachS * (3 - 2 * this.reachS) * idleFactor;
        // (yaw model: + = ke kanan kuda; pitch leher + = menjulur ke depan-bawah)
        s.neckYawDeg = lerp(s.neckYawDeg, -this.reachYawHold * 0.7, e);
        s.headYawDeg = lerp(s.headYawDeg, -this.reachYawHold * 0.3, e);
        s.neckPitchDeg += 16 * e;
        s.headPitchDeg -= 6 * e;
      }

      // Telinga hidup siaga & berkedut responsif (maju saat penasaran/diam, sedikit rebah saat dipacu cepat/gallop!)
      const tEar = (tSim + IP.tOff * 1.7) * IP.earRate;
      const earFlick = Math.sin(tEar * 2.3) * 2.8 + Math.sin(tEar * 5.7) * 1.4;
      s.earPerkDeg =
        lerp(lerp(11 + earFlick, 12 + earFlick * 0.6, wTrot), -11, wGallop) -
        Math.max(0, accelSurge) * 6.5;

      // Ekor mengalir organik sesuai 4 tingkat kecepatan + hentakan pacu + kibasan alami non-periodik:
      const wRunSnap = smoothstep(2.4, 5.5, spd);
      const tTail = (tSim + IP.tOff * 2.3) * IP.tailRate;
      const idleTailSwish = (Math.sin(tTail * 1.35) * 4.2 + Math.pow(Math.max(0, Math.sin(tTail * 0.47)), 5) * 14.0 * Math.sin(tTail * 4.8)) * IP.tailAmp;
      s.tailLiftDeg =
        lerp(lerp(lerp(8, 21, wTrot), 32, wCanter), 44, wGallop) +
        Math.max(0, accelSurge) * 5.5 +
        wRunSnap * Math.sin((this.phase - 0.25) * tau) * 5.5;
      s.tailSwishDeg =
        lerp(idleTailSwish, Math.sin(this.phase * tau) * 8.5 * organicMod, wWalk) -
        clamp(this.turnRate * 7.5, -18, 18);

      // Ayunan sanggurdi saat kuda melaju
      s.stirrupSwingRad =
        wWalk * lerp(lerp(lerp(0.05, 0.15, wTrot), 0.24, wCanter), 0.35 + Math.sin(this.phase * tau) * 0.09, wGallop);
    }

    // Kedipan mata hidup setiap ~4.5 detik
    const bp = this.idlePersona.blinkPeriod;
    const blinkCyc = (this.simTime + this.idlePersona.tOff) % bp;
    s.blink = blinkCyc > bp - 0.18 ? Math.sin(((blinkCyc - (bp - 0.18)) / 0.18) * Math.PI) : 0;

    for (let i = 0; i < 4; i++) {
      s.hooves[i].x = this.hooves[i].x;
      s.hooves[i].y = this.hooves[i].y;
      s.hooves[i].z = this.hooves[i].z;
      s.hooves[i].pitchRad = this.hooves[i].pitchRad;
    }
  }

  /** Terapkan snapshot terinterpolasi (`prevSnap` -> `curSnap`) atau pose Ragdoll 3D langsung ke `HorseModel`! */
  applyToModel(model: HorseModel, alpha = 1) {
    if (this.specialState === 'ragdoll') {
      model.applyRagdollWorldPose(this.ragdoll.renderState);
      return;
    }
    if (this.specialState === 'ragdoll_revive') {
      model.applyRagdollWorldPose(this.ragReviveRender);
      return;
    }
    blendHorseSnapshots(this.prevSnap, this.curSnap, alpha, this.renderScratch);
    model.applyLocomotionWorldIK({
      x: this.renderScratch.x,
      z: this.renderScratch.z,
      groundY: this.renderScratch.groundY,
      groundPitchDeg: this.groundPitchDeg,
      heading: this.renderScratch.heading,
      barrelY: this.renderScratch.barrelY,
      bodyPitchDeg: this.renderScratch.bodyPitchDeg,
      bodyRollDeg: this.renderScratch.bodyRollDeg,
      spineBendDeg: this.renderScratch.spineBendDeg,
      neckPitchDeg: this.renderScratch.neckPitchDeg,
      neckYawDeg: this.renderScratch.neckYawDeg,
      headPitchDeg: this.renderScratch.headPitchDeg,
      headYawDeg: this.renderScratch.headYawDeg,
      headRollDeg: this.renderScratch.headRollDeg,
      earPerkDeg: this.renderScratch.earPerkDeg,
      tailLiftDeg: this.renderScratch.tailLiftDeg,
      tailSwishDeg: this.renderScratch.tailSwishDeg,
      blink: this.renderScratch.blink,
      stirrupSwingRad: this.renderScratch.stirrupSwingRad,
      hoovesWorld: this.renderScratch.hooves,
    });
  }
}
