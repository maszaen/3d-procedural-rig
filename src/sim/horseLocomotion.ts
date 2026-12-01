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
import { HORSE_DIM, type HorseModel } from './horseModel';
import { clamp, lerp, smoothstep, wrapAngle } from './mathx';
import type { NavSystem } from './nav';
import type { Terrain } from './terrain';

const RAD2DEG = 180 / Math.PI;
const GRAVITY = 18.5;
/** Tinggi undakan maksimum yang boleh dinaiki kuda (tangga/trotoar <= 0.42m boleh, platform tinggi ditahan!). */
const MAX_HORSE_STEP_UP = 0.42;

export type HorseGaitLabel = 'idle' | 'graze' | 'back' | 'walk' | 'trot' | 'gallop' | 'rear' | 'jump';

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
 * Waktu pendaratan kuku (`strikeTime ∈ [0, 1)`) sepanjang 1 siklus langkah penuh (`legPhase = (phase - strikeTime) mod 1`):
 *   • 4-Beat Walk   (`HL 0.00 -> FL 0.25 -> HR 0.50 -> FR 0.75`): 4 ketukan merata 25%, 0 kaki bareng!
 *   • 4-Beat Trot   (`HL 0.00 -> FL 0.37 -> HR 0.50 -> FR 0.87`): Western Fox-Trot / Dissociated Trot (kaki belakang mendahului depan, 0 kaki bareng!)
 *   • 4-Beat Gallop (`HL 0.00 -> HR 0.22 -> FL 0.44 -> FR 0.69`): Transverse Gallop Muybridge + fase melayang terkumpul (`0.96..1.00`)!
 */
const STRIKE_WALK = [0.25, 0.75, 0.0, 0.5] as const;
const STRIKE_TROT = [0.37, 0.87, 0.0, 0.5] as const;
const STRIKE_GALLOP = [0.44, 0.69, 0.0, 0.22] as const;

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
  gallopMaxSpeed = 7.6;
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
  private navWaypoints: Array<{ x: number; z: number }> = [];
  private navWpIdx = 0;
  private navReplanTimer = 0;

  /** Mode jelajah mandiri (Autonomous Roaming saat tidak ditunggangi) */
  autonomousRoam = false;
  isMountedOrBusy = false;
  private roamIdleTimer = 2.4;
  private idleStillTimer = 0;
  private grazeBlend = 0;

  /** Siklus langkah & aksi spesial Rasional RDR2 (`rear` | `jump_runup` | `jump_windup` | `jump`) */
  phase = 0;
  simTime = 0;
  gaitLabel: HorseGaitLabel = 'idle';

  private specialState: 'none' | 'rear' | 'jump_runup' | 'jump_gather' | 'jump_push' | 'jump' | 'jump_land' = 'none';
  private specialTimer = 0;
  private airY = 0;
  private airVy = 0;
  private jumpLaunchVy = 4.6;
  private preJumpSpeed = 5.5;
  private jumpPushProgress = 0;
  /** Keadaan masuk mulus saat kaki depan mulai menyentuh tanah (`jump -> jump_land`) agar 0.0mm & 0.0° patah/hentakan! */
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

  /** Bobot transisi gait terhaluskan (`slew-limited`) agar `strikeTime` tidak pernah menggeser urutan/fase kaki secara mendadak! */
  private wTrotS = 0;
  private wGallopS = 0;
  /** Impuls dorongan pinggul belakang saat kaki belakang menghentak tanah pada Trot/Gallop */
  private hindKickPulse = 0;

  /** Keadaan terhaluskan untuk animasi sekunder organik (termasuk lengkungan tulang belakang kanan-kiri `spineBendDegS`!) */
  private slopePitchDegS = 0;
  private bodyRollDegS = 0;
  spineBendDegS = 0;
  private neckYawDegS = 0;
  private headYawDegS = 0;
  private brakeSquatS = 0;
  private reinPullBlendS = 0;
  private prevSpeed = 0;

  /** Kontrol Tali Kendali RDR2 (`Ctrl` = Rem Aktif -> Mundur Sangat Pelan; `WASD` murni maju/putar balik!) */
  private reinCtrlHeld = false;
  private reinSteerInput = 0;
  private reinStoppedTimer = 0;
  private wasBrakingFromForward = false;
  private inUTurnLatch = false;
  private uTurnSign: 1 | -1 = 1;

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

  private restHoofWorld(i: number, cx = this.x, cz = this.z, head = this.heading) {
    const sn = Math.sin(head);
    const cs = Math.cos(head);
    const lx = REST_LOCAL_X[i];
    const lz = REST_LOCAL_Z[i];
    // Konvensi lokal Rigmo: +Z depan = (sin(h), cos(h)), +X kiri = (cos(h), -sin(h))
    const rawWx = cx + lx * cs + lz * sn;
    const rawWz = cz - lx * sn + lz * cs;
    const safe = this.clampHoofXZAgainstObstacles(rawWx, rawWz, this.groundY, 0.11);
    const wy = this.hoofGroundAt(safe.x, safe.z, this.groundY);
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
    this.grazeBlend = 0;
    this.slopePitchDegS = 0;
    this.bodyRollDegS = 0;
    this.spineBendDegS = 0;
    this.neckYawDegS = 0;
    this.headYawDegS = 0;
    this.brakeSquatS = 0;
    this.reinPullBlendS = 0;
    this.prevSpeed = 0;
    this.reinCtrlHeld = false;
    this.reinSteerInput = 0;
    this.reinStoppedTimer = 0;
    this.wasBrakingFromForward = false;
    this.inUTurnLatch = false;
    this.walkWarmupTimer = 0;
    this.wTrotS = 0;
    this.wGallopS = 0;
    this.hindKickPulse = 0;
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

  /** Jalan mandiri menggunakan A* Pathfinding `NavSystem` (dipakai untuk siulan `[H]`, klik lantai, & jelajah AI). */
  moveTo(tx: number, tz: number, speed = 4.5, stopRadius = 0.65) {
    this.cmdMode = 'target';
    this.targetX = tx;
    this.targetZ = tz;
    this.targetSpeed = clamp(speed, 1.2, this.gallopMaxSpeed);
    this.targetStopRadius = Math.max(0.35, stopRadius);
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
    this.grazeBlend = 0;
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
    this.grazeBlend = 0;

    const isStationary = this.speed < 0.18 && this.cmdMode === 'none';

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
    } else if (this.speed < 4.25) {
      // Sedang berjalan pelan -> pacu lari sepersekian detik dulu (`jump_runup`) sebelum ancang-ancang lompat!
      this.specialState = 'jump_runup';
      this.specialTimer = 0;
    } else {
      // Sudah berlari -> kumpulkan kaki belakang ke titik tumpu pas (`jump_gather`) dengan kecepatan penuh!
      this.preJumpSpeed = this.speed;
      this.specialState = 'jump_gather';
      this.specialTimer = 0;
    }
  }

  get isAirborne(): boolean {
    return this.specialState === 'jump' || this.specialState === 'jump_land';
  }

  get isRearing(): boolean {
    return this.specialState === 'rear';
  }

  /* ─────────────────── STEP SIMULASI FISIKA & GAIT PREDIKTIF (120 Hz) ─────────────────── */
  step(dt: number) {
    copySnapshot(this.prevSnap, this.curSnap);
    this.simTime += dt;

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
      if (distGoal <= this.targetStopRadius) {
        this.stopCommand();
      } else {
        this.navReplanTimer -= dt;
        if (this.navReplanTimer <= 0 && this.nav) this.replanPath();
        while (this.navWpIdx < this.navWaypoints.length - 1) {
          const wp = this.navWaypoints[this.navWpIdx];
          if (Math.hypot(wp.x - this.x, wp.z - this.z) < 0.75) this.navWpIdx++;
          else break;
        }
        const wp = this.navWaypoints[this.navWpIdx] ?? { x: this.targetX, z: this.targetZ };
        const dx = wp.x - this.x;
        const dz = wp.z - this.z;
        const dm = Math.max(1e-4, Math.hypot(dx, dz));
        // Kurva pengereman antisipatif v = sqrt(2·a·d) agar inersia kuda berhenti tepat di titik tujuan tanpa kelewatan!
        const remDist = Math.max(0, distGoal - this.targetStopRadius * 0.55);
        const spd = Math.min(this.targetSpeed, Math.max(0.85, Math.sqrt(2 * 2.35 * remDist)));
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

    const prevHeadingForPivot = this.heading;
    const isJumpPhase =
      this.specialState === 'jump_gather' ||
      this.specialState === 'jump_push' ||
      this.specialState === 'jump';

    if (this.reinCtrlHeld && this.specialState === 'none') {
      this.inUTurnLatch = false;
      this.walkWarmupTimer = Math.max(0, this.walkWarmupTimer - dt * 2.5);
      this.reinPullBlendS = lerp(this.reinPullBlendS, 1, Math.min(1, dt * 9));

      if (curSignedFwd > 0.08) {
        this.wasBrakingFromForward = true;
        this.reinStoppedTimer = 0;
        const turnDelta = clamp(-this.turnRate, -4.0 * dt, 4.0 * dt);
        this.turnRate += turnDelta;
        const activeBrakeDecel = 4.2 + 1.25 * curSignedFwd;
        const nextFwd = Math.max(0, curSignedFwd - activeBrakeDecel * dt);
        this.vx = fwdX * nextFwd;
        this.vz = fwdZ * nextFwd;
      } else {
        this.reinStoppedTimer += dt;
        if (this.wasBrakingFromForward && this.reinStoppedTimer < 0.16) {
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

      // Kelenturan Badan & Kemudi Proporsional Kecepatan:
      //  • Semakin LAMBAT kuda (`speedFlex -> 1.0`): badan leluasa membengkok kanan-kiri (±25°) & putar balik sangat mudah dikontrol (~2.55 rad/s)!
      //  • Semakin CEPAT kuda (`speedFlex -> 0.0`): badan terkunci lurus & radius belok melebar realistis (~0.92 rad/s)!
      const speedFlex = 1 - smoothstep(0.65, 5.65, this.speed);
      const agiFactor = clamp(0.90 + (this.agility - 1.0) * 0.22, 0.78, 1.12);
      const maxTurnRate = lerp(0.92, 2.55, speedFlex) * agiFactor;
      const desiredTurnRate = clamp(rawDiff * lerp(2.0, 3.6, speedFlex) * agiFactor, -maxTurnRate, maxTurnRate);
      const maxTurnAccel = lerp(3.4, 7.2, speedFlex) * agiFactor;
      this.turnRate += clamp(desiredTurnRate - this.turnRate, -maxTurnAccel * dt, maxTurnAccel * dt);
      this.heading = wrapAngle(this.heading + this.turnRate * dt);

      const isSprintOrRunup = desSpeed > 2.55 || this.specialState === 'jump_runup';
      let effectiveDesSpeed = desSpeed;
      if (isSprintOrRunup) {
        this.walkWarmupTimer = Math.min(3.4, this.walkWarmupTimer + dt * 2.6);
      } else if (this.cmdMode === 'velocity') {
        this.walkWarmupTimer = Math.min(3.4, this.walkWarmupTimer + dt);
        const uWarm = clamp(this.walkWarmupTimer / 3.15, 0, 1);
        const warmCurve = uWarm * uWarm * (3 - 2 * uWarm) * (0.32 + 0.68 * uWarm);
        effectiveDesSpeed = lerp(Math.min(0.52, desSpeed), desSpeed, warmCurve);
      }

      const turnThrottle =
        absDiff > 1.55
          ? 0.40
          : clamp(1 - Math.max(0, absDiff - 0.55) * 0.42, 0.42, 1.0);
      let targetFwd =
        absDiff > 1.55
          ? clamp(effectiveDesSpeed * turnThrottle, 0.54, 0.88)
          : Math.max(0.48, effectiveDesSpeed * turnThrottle);

      const curFwdOnly = Math.max(0, curSignedFwd);
      let nextSpd = curFwdOnly;

      // SESAAT SETELAH KAKI DEPAN MENYENTUH TANAH (`jumpLandDipTimer`: 0.42 -> 0.00s):
      //  • 0.18 detik pertama (selama kaki depan meredam beban): kecepatan melambat halus ke ~66%!
      //  • 0.24 detik berikutnya (begitu kaki belakang menyusul menapak): langsung bangkit mulus ke momentum lari penuh!
      if (this.jumpLandDipTimer > 0) {
        const elapsedLand = 0.42 - this.jumpLandDipTimer;
        const dipSpd = Math.max(2.2, this.preJumpSpeed * 0.66);
        if (elapsedLand < 0.18) {
          const uDip = elapsedLand / 0.18;
          nextSpd = lerp(this.preJumpSpeed, dipSpd, smoothstep(0, 1, uDip));
        } else {
          const uRec = (elapsedLand - 0.18) / 0.24;
          const resumeGoal = Math.max(targetFwd, this.preJumpSpeed * 0.99);
          nextSpd = lerp(dipSpd, resumeGoal, smoothstep(0, 1, uRec));
        }
      } else if (targetFwd >= curFwdOnly) {
        const maxAccel =
          this.specialState === 'jump_runup'
            ? 5.2
            : isSprintOrRunup
            ? lerp(2.35, 3.85, smoothstep(0.25, 2.8, curFwdOnly))
            : 1.45;
        nextSpd = Math.min(targetFwd, curFwdOnly + maxAccel * dt);
      } else {
        const maxDecel = 2.65 + 0.45 * curFwdOnly;
        nextSpd = Math.max(targetFwd, curFwdOnly - maxDecel * dt);
      }

      this.vx = Math.sin(this.heading) * nextSpd;
      this.vz = Math.cos(this.heading) * nextSpd;
    } else {
      this.inUTurnLatch = false;
      this.reinPullBlendS = lerp(this.reinPullBlendS, 0, Math.min(1, dt * 8));
      this.turnRate += clamp(-this.turnRate, -4.2 * dt, 4.2 * dt);
      if (this.jumpLandDipTimer > 0 && curSignedFwd > 0.1) {
        // Bila user sudah lepas WASD tepat saat mendarat, tetap rem mendarat halus dulu lalu meluncur sisa 1 langkah
        const elapsedLand = 0.42 - this.jumpLandDipTimer;
        const dipSpd = Math.max(1.6, this.preJumpSpeed * 0.64);
        const nextSpd =
          elapsedLand < 0.18
            ? lerp(this.preJumpSpeed, dipSpd, smoothstep(0, 1, elapsedLand / 0.18))
            : Math.max(0, this.speed - 3.2 * dt);
        this.vx = fwdX * nextSpd;
        this.vz = fwdZ * nextSpd;
      } else if (curSignedFwd < -0.01) {
        const nextRev = Math.min(0, curSignedFwd + 1.45 * dt);
        this.vx = fwdX * nextRev;
        this.vz = fwdZ * nextRev;
      } else if (this.speed > 0.001) {
        const coastDecel = 2.15 + 0.95 * this.speed;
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
    const dHeading = wrapAngle(this.heading - prevHeadingForPivot);
    const haunchPivotBlend =
      this.specialState === 'none' && !this.reinCtrlHeld
        ? (1 - smoothstep(0.9, 2.8, this.speed)) * smoothstep(0.25, 0.95, Math.abs(this.turnRate))
        : 0;
    const pivotShift = 0.28 * haunchPivotBlend;
    const pivotArcDx = pivotShift * (Math.sin(this.heading) - Math.sin(prevHeadingForPivot));
    const pivotArcDz = pivotShift * (Math.cos(this.heading) - Math.cos(prevHeadingForPivot));

    let hoofPullX = 0;
    let hoofPullZ = 0;
    if (this.specialState === 'none' && Math.abs(this.turnRate) > 0.20 && this.speed > 0.08 && this.speed < 2.6) {
      let sumErrX = 0;
      let sumErrZ = 0;
      let cnt = 0;
      const csH = Math.cos(this.heading);
      const snH = Math.sin(this.heading);
      for (let i = 0; i < 4; i++) {
        if (this.hooves[i].mode === 'stance') {
          const idealX = this.x + REST_LOCAL_X[i] * csH + REST_LOCAL_Z[i] * snH;
          const idealZ = this.z - REST_LOCAL_X[i] * snH + REST_LOCAL_Z[i] * csH;
          sumErrX += this.hooves[i].x - idealX;
          sumErrZ += this.hooves[i].z - idealZ;
          cnt++;
        }
      }
      if (cnt > 0) {
        hoofPullX = (sumErrX / cnt) * Math.min(0.22, dt * 2.0) * (1 + Math.abs(dHeading) * 3);
        hoofPullZ = (sumErrZ / cnt) * Math.min(0.22, dt * 2.0) * (1 + Math.abs(dHeading) * 3);
      }
    }

    // Integrasi posisi murni tanpa denyut kecepatan buatan agar kuku yang terkunci di dunia 100% sinkron!
    const isAirStep = this.specialState === 'jump';
    const stepRefY = isAirStep ? Math.max(this.groundY, this.airY) : this.groundY;
    const stepAllow = isAirStep ? 0.05 : MAX_HORSE_STEP_UP;
    this.terrain.refY = stepRefY;
    let nextX = this.x + this.vx * dt + pivotArcDx + hoofPullX;
    let nextZ = this.z + this.vz * dt + pivotArcDz + hoofPullZ;

    const sn = Math.sin(this.heading);
    const cs = Math.cos(this.heading);
    const bodyColR = 0.39;

    // 1) Dada depan (+0.36m): tolak dinding padat (`solids`) & sisi vertikal platform tinggi (`BoxPrim` > +0.42m)
    const f1 = this.terrain.collideCircle(nextX + sn * 0.36, nextZ + cs * 0.36, bodyColR);
    const f2 = this.terrain.collideElevatedBoxes(f1.x, f1.z, bodyColR, stepRefY, stepAllow, undefined, 1.65);
    nextX += f2.x - (nextX + sn * 0.36);
    nextZ += f2.z - (nextZ + cs * 0.36);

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

    // Cek beda ketinggian tebing curam saat di darat (jangan naik tembok tinggi > 0.42m tanpa tangga!)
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
      this.groundY = lerp(this.groundY, rawGroundHere, Math.min(1, dt * 22));
    }

    this.speed = Math.hypot(this.vx, this.vz);
    this.signedForwardSpeed = this.vx * Math.sin(this.heading) + this.vz * Math.cos(this.heading);

    // Perlambatan dari lari / tarik rem `Ctrl` -> kuda menurunkan pinggul sedikit (Western Sliding Stop Squat!)
    const decelRate = (this.prevSpeed - this.speed) / Math.max(dt, 1e-4);
    this.prevSpeed = this.speed;
    const wantSquat =
      this.signedForwardSpeed > 0.8 && decelRate > 2.4
        ? clamp((decelRate - 2.4) * 0.011 + (this.reinCtrlHeld ? 0.022 : 0), 0, 0.072)
        : 0;
    this.brakeSquatS = lerp(this.brakeSquatS, wantSquat, Math.min(1, dt * 10));

    // Kemiringan tanjakan permukaan tanah di bawah dada depan vs pinggul belakang (gunakan `hoofGroundAt` agar anti-platform!)
    const frontGround = this.hoofGroundAt(this.x + sn * 0.36, this.z + cs * 0.36, this.groundY);
    const rearGround = this.hoofGroundAt(this.x - sn * 0.36, this.z - cs * 0.36, this.groundY);
    const rawSlopeDeg =
      Math.abs(frontGround - rearGround) < 0.85
        ? Math.atan2(frontGround - rearGround, 0.72) * RAD2DEG
        : 0;
    this.slopePitchDegS = lerp(this.slopePitchDegS, clamp(rawSlopeDeg, -28, 28), Math.min(1, dt * 12));

    // Lengkungan Tulang Belakang Kanan-Kiri (`spineBendDegS`) Proporsional Kecepatan + Antisipasi Kepala/Leher:
    //  • Semakin lambat (`speedFlex -> 1.0`): badan kuda leluasa melengkung hingga ±25° mengikuti arah belok!
    //  • Semakin cepat (`speedFlex -> 0.0`): badan terkunci lurus (maks ±1.8° saat gallop kencang)!
    const speedFlex =
      this.specialState === 'rear' || this.specialState === 'jump'
        ? 0
        : 1 - smoothstep(0.65, 5.65, this.speed);
    const maxSpineBendDeg = lerp(1.8, 25.0, speedFlex);
    const rawSpineWant = (headDiff * RAD2DEG * 0.36 + this.turnRate * 9.8) * (0.07 + 0.93 * speedFlex);
    const wantSpineBendDeg = clamp(rawSpineWant, -maxSpineBendDeg, maxSpineBendDeg);

    const wantNeckYaw = clamp(headDiff * RAD2DEG * 0.42 + this.turnRate * 5.2, -26, 26);
    const wantHeadYaw = clamp(headDiff * RAD2DEG * 0.28 + this.turnRate * 3.8, -18, 18);
    const wantBankDeg = clamp(-this.turnRate * this.speed * 0.58, -9.5, 9.5);

    this.spineBendDegS = lerp(this.spineBendDegS, wantSpineBendDeg, Math.min(1, dt * 9.5));
    this.neckYawDegS = lerp(this.neckYawDegS, wantNeckYaw, Math.min(1, dt * 11));
    this.headYawDegS = lerp(this.headYawDegS, wantHeadYaw, Math.min(1, dt * 13));
    this.bodyRollDegS = lerp(this.bodyRollDegS, wantBankDeg, Math.min(1, dt * 9));

    // Timer merumput otomatis saat kuda berdiri tenang tanpa pengendara
    if (this.speed < 0.06 && Math.abs(this.turnRate) < 0.08 && !this.isMountedOrBusy && this.specialState === 'none') {
      this.idleStillTimer += dt;
    } else {
      this.idleStillTimer = 0;
    }
    const wantGraze = this.idleStillTimer > 4.2 ? 1 : 0;
    this.grazeBlend = lerp(this.grazeBlend, wantGraze, Math.min(1, dt * (wantGraze ? 1.8 : 5.5)));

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

  /* ─────────────────── AKSI 2A: ANCANG-ANCANG (`jump_gather` — Menempatkan Kaki Belakang Sampai Dirasa Pas!) ─────────────────── */
  private stepJumpGather(dt: number) {
    this.specialTimer += dt;
    this.gaitLabel = 'gallop';

    const sn = Math.sin(this.heading);
    const cs = Math.cos(this.heading);

    // Kaki depan menyelesaikan tumpuannya sambil bersiap lepas landas,
    // sementara KEDUA KAKI BELAKANG (`HL=2, HR=3`) diayun cepat ke bawah perut (titik pegas pas!) TANPA teleport!
    let hindReadyCount = 0;
    for (let i = 0; i < 4; i++) {
      const h = this.hooves[i];
      const rw = this.restHoofWorld(i);

      if (i >= 2) {
        const relLong = (h.x - rw.x) * sn + (h.z - rw.z) * cs;
        const sweetLead = i === 2 ? 0.30 : 0.22;

        // Kaki belakang dinyatakan "SUDAH PAS" bila menapak jauh di depan pinggul (`relLong >= +0.10m`) siap mendorong kuat!
        if (h.mode === 'stance' && relLong >= 0.10) {
          h.y = this.hoofGroundAt(h.x, h.z, this.groundY);
          h.pitchRad = 0;
          hindReadyCount++;
        } else {
          if (h.mode === 'stance') {
            h.mode = 'swing';
            h.liftX = h.x;
            h.liftY = h.y;
            h.liftZ = h.z;
            h.swingT = 0;
          }
          h.swingT = Math.min(1, h.swingT + dt / 0.13);
          const s = h.swingT;
          // Targetkan titik mendarat di bawah perut saat `rem` berakhir
          const rem = (1 - s) * 0.13;
          const futRest = this.restHoofWorld(i, this.x + this.vx * rem, this.z + this.vz * rem, this.heading);
          const safe = this.clampHoofXZAgainstObstacles(
            futRest.x + sn * sweetLead,
            futRest.z + cs * sweetLead,
            this.groundY,
            0.12
          );
          h.landX = safe.x;
          h.landZ = safe.z;
          h.landY = this.hoofGroundAt(safe.x, safe.z, this.groundY);

          const uH = s * s * (3 - 2 * s);
          h.x = lerp(h.liftX, h.landX, uH);
          h.z = lerp(h.liftZ, h.landZ, uH);
          h.y = lerp(h.liftY, h.landY, uH) + Math.sin(s * Math.PI) * 0.14;
          h.pitchRad = Math.sin(s * Math.PI) * 0.35;
          if (h.swingT >= 0.98) {
            h.mode = 'stance';
            h.x = h.landX;
            h.z = h.landZ;
            h.y = h.landY;
            h.pitchRad = 0;
            hindReadyCount++;
          }
        }
      } else {
        // Kaki depan menapak atau mendarat cepat sebelum diangkat saat fase dorong belakang
        if (h.mode === 'swing') {
          h.swingT = Math.min(1, h.swingT + dt / 0.14);
          const s = h.swingT;
          h.x = lerp(h.liftX, h.landX, s);
          h.z = lerp(h.liftZ, h.landZ, s);
          h.y = lerp(h.liftY, h.landY, s) + Math.sin(s * Math.PI) * 0.10;
          if (h.swingT >= 0.98) {
            h.mode = 'stance';
            h.y = this.hoofGroundAt(h.x, h.z, this.groundY);
            h.pitchRad = 0;
          }
        } else {
          h.y = this.hoofGroundAt(h.x, h.z, this.groundY);
          h.pitchRad = 0;
        }
      }
    }

    // Begitu kedua kaki belakang SUDAH MENAPAK PAS di bawah perut -> masuk fase Dorong Berdiri (`jump_push`)!
    if ((hindReadyCount === 2 && this.specialTimer >= 0.08) || this.specialTimer >= 0.23) {
      for (const hi of [2, 3] as const) {
        this.hooves[hi].mode = 'stance';
        this.hooves[hi].y = this.hoofGroundAt(this.hooves[hi].x, this.hooves[hi].z, this.groundY);
        this.hooves[hi].pitchRad = 0;
      }
      this.specialState = 'jump_push';
      this.specialTimer = 0;
      this.jumpPushProgress = 0;
    }
  }

  /* ─────────────────── AKSI 2B: TOLAKAN KAKI BELAKANG (`jump_push` — Kaki Belakang Mendorong & Badan Sedikit Berdiri!) ─────────────────── */
  private stepJumpPushOff(dt: number) {
    const PUSH_DUR = 0.15;
    this.specialTimer += dt;
    this.gaitLabel = 'jump';

    const sn = Math.sin(this.heading);
    const cs = Math.cos(this.heading);

    // 1) KEDUA KAKI BELAKANG TERKUNCI 100% DI TANAH MENDORONG BUMI!
    let minHindRelLong = Infinity;
    for (const hi of [2, 3] as const) {
      this.hooves[hi].mode = 'stance';
      this.hooves[hi].y = this.hoofGroundAt(this.hooves[hi].x, this.hooves[hi].z, this.groundY);
      this.hooves[hi].pitchRad = 0;
      const rw = this.restHoofWorld(hi);
      const rel = (this.hooves[hi].x - rw.x) * sn + (this.hooves[hi].z - rw.z) * cs;
      if (rel < minHindRelLong) minHindRelLong = rel;
    }

    // Progres dorongan dihitung LANGSUNG dari jarak ekstensi dorong kaki belakang (+0.24m -> -0.43m)!
    const strokeU = clamp((0.24 - minHindRelLong) / 0.66, 0, 1);
    const u = clamp(Math.max(this.specialTimer / PUSH_DUR, strokeU), 0, 1);
    this.jumpPushProgress = u;

    // 2) KEDUA KAKI DEPAN TERANGKAT NAIK & MENEKUK seiring badan kuda sedikit berdiri (+29°) akibat dorongan kaki belakang!
    const easeU = smoothstep(0, 1, u);
    for (let i = 0; i < 2; i++) {
      const rw = this.restHoofWorld(i);
      const asymLift = i === 0 ? 0.46 : 0.35;
      const asymFwd = i === 0 ? 0.28 : 0.17;
      this.hooves[i].mode = 'swing';
      this.hooves[i].x = rw.x + sn * (asymFwd * easeU);
      this.hooves[i].z = rw.z + cs * (asymFwd * easeU);
      this.hooves[i].y = this.groundY + asymLift * easeU;
      this.hooves[i].pitchRad = 0.78 * easeU;
    }

    // Saat kaki belakang sudah mendorong penuh ke belakang (`u >= 1`), lepas landas ke udara!
    if (u >= 1) {
      this.specialState = 'jump';
      this.specialTimer = 0;
      this.airY = this.groundY + 0.13;
      this.jumpLaunchVy = 2.35 + clamp(this.preJumpSpeed, 3.2, 7.8) * 0.34;
      this.airVy = this.jumpLaunchVy;
    }
  }

  /* ─────────────────── AKSI 2C: MELAYANG (`jump` — Kaki Depan Menjulur Siap Menyambut Tanah Lebih Dulu!) ─────────────────── */
  private stepEquineJump(dt: number) {
    this.specialTimer += dt;
    this.gaitLabel = 'jump';

    this.airVy -= GRAVITY * dt;
    this.airY += this.airVy * dt;

    const sn = Math.sin(this.heading);
    const cs = Math.cos(this.heading);
    const clearH = Math.max(0, this.airY - this.groundY);

    // Progres busur terbang kontinu `uAir ∈ [0..1]`
    const totalAirSpan = this.jumpLaunchVy + Math.sqrt(this.jumpLaunchVy * this.jumpLaunchVy + 2 * GRAVITY * 0.13);
    const uAir = clamp((this.jumpLaunchVy - this.airVy) / Math.max(4.0, totalAirSpan), 0, 1);

    // Koreografi 4 Kaki di Udara:
    //  • Saat turun (`uAir > 0.50`), KAKI DEPAN menjulur lebih dulu ke bawah-depan menyambut tanah,
    //  • Sedangkan KAKI BELAKANG tetap terangkat melipat tinggi di udara sehingga JELAS kaki depan mendarat duluan!
    for (let i = 0; i < 4; i++) {
      const isFront = i < 2;
      const rw = this.restHoofWorld(i);

      if (isFront) {
        const leadBias = i === 0 ? 0.08 : 0.14;
        const reachFwd = lerp(0.22 + leadBias * 0.4, 0.36 + leadBias, smoothstep(0.26, 0.88, uAir));
        const tuckHeight =
          i === 0
            ? lerp(0.44, -0.10, smoothstep(0.36, 0.90, uAir))
            : lerp(0.35, 0.02, smoothstep(0.42, 0.94, uAir));

        this.hooves[i].mode = 'swing';
        this.hooves[i].x = rw.x + sn * reachFwd;
        this.hooves[i].z = rw.z + cs * reachFwd;
        this.hooves[i].y = Math.max(rw.y, this.airY + tuckHeight * 0.72);
        this.hooves[i].pitchRad = lerp(0.78, -0.10, smoothstep(0.32, 0.92, uAir));
      } else {
        const stagBias = i === 2 ? -0.04 : 0.06;
        const reachBack = lerp(-0.38 + stagBias, 0.10 + stagBias, smoothstep(0.08, 0.92, uAir));
        const hindFold = Math.sin(clamp(uAir * 0.82, 0, 1) * Math.PI);
        const tuckLift = 0.14 + hindFold * 0.24;

        this.hooves[i].mode = 'swing';
        this.hooves[i].x = rw.x + sn * reachBack;
        this.hooves[i].z = rw.z + cs * reachBack;
        this.hooves[i].y = Math.max(rw.y + 0.18, this.airY + Math.min(clearH * 0.92 + 0.12, tuckLift));
        this.hooves[i].pitchRad = lerp(0.68, 0.28, smoothstep(0.25, 0.95, uAir));
      }
    }

    // Begitu dada & kaki depan menjangkau dekat tanah (`airY <= groundY + 0.145` saat turun) SEMENTARA pinggul & kaki belakang
    // masih tinggi di udara (~+0.30m), masuk ke fase Pendaratan Mulus Berurutan (`jump_land`) TANPA hentakan patah!
    if (this.specialTimer > 0.12 && this.airY <= this.groundY + 0.145 && this.airVy <= 0) {
      const archLift = Math.sin(uAir * Math.PI) * 0.055;
      const basculePitch = lerp(28.0, -14.5, smoothstep(0.0, 0.94, uAir));

      this.landEntryClearY = Math.max(0.04, this.airY - this.groundY + archLift);
      this.landEntryVy = this.airVy;
      this.landEntryPitchDeg = basculePitch;
      for (let i = 0; i < 4; i++) {
        this.landEntryHooves[i].x = this.hooves[i].x;
        this.landEntryHooves[i].y = this.hooves[i].y;
        this.landEntryHooves[i].z = this.hooves[i].z;
        this.landEntryHooves[i].pitchRad = this.hooves[i].pitchRad;
        this.landEntryHooves[i].landed = false;
      }

      this.specialState = 'jump_land';
      this.specialTimer = 0;
      this.jumpLandDipTimer = 0.42;
      this.brakeSquatS = 0;
    }
  }

  /* ─────────────────── AKSI 2D: PENDARATAN MULUS KAKI DEPAN DULUAN (`jump_land` — Tanpa Hentakan, Depan -> Belakang!) ─────────────────── */
  private stepJumpLandRoll(dt: number) {
    const LAND_DUR = 0.27;
    this.specialTimer += dt;
    const u = clamp(this.specialTimer / LAND_DUR, 0, 1);
    this.gaitLabel = 'jump';
    this.airY = lerp(this.groundY + 0.14, this.groundY, smoothstep(0, 1, u));
    this.airVy = 0;
    this.brakeSquatS = 0;

    const sn = Math.sin(this.heading);
    const cs = Math.cos(this.heading);

    // Jadwal pendaratan berurutan 4-ketukan yang SANGAT JELAS & MULUS:
    //  1) `FL` (Kaki Depan Kiri, i=0) menyentuh tanah paling dulu pada `u = 0.06` (~16 ms)
    //  2) `FR` (Kaki Depan Kanan, i=1) menyusul mulus pada `u = 0.28` (~76 ms)
    //  3) `HL` (Kaki Belakang Kiri, i=2) baru mendarat jauh sesudahnya pada `u = 0.80` (~216 ms — selisih 0.20 detik penuh!)
    //  4) `HR` (Kaki Belakang Kanan, i=3) mendarat terakhir pada `u = 0.97` (~262 ms) langsung menyambung Gallop!
    const touchU = [0.06, 0.28, 0.80, 0.97] as const;
    const leadFwd = [0.38, 0.48, 0.36, 0.48] as const;

    for (let i = 0; i < 4; i++) {
      const h = this.hooves[i];
      const ent = this.landEntryHooves[i];
      const tu = touchU[i];

      if (u >= tu) {
        if (!ent.landed) {
          ent.landed = true;
          const rwNow = this.restHoofWorld(i);
          const candX = i === 0 ? lerp(ent.x, rwNow.x + sn * leadFwd[i], 0.35) : rwNow.x + sn * leadFwd[i];
          const candZ = i === 0 ? lerp(ent.z, rwNow.z + cs * leadFwd[i], 0.35) : rwNow.z + cs * leadFwd[i];
          const safe = this.clampHoofXZAgainstObstacles(candX, candZ, this.groundY, 0.12);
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
        // Masih melayang turun secara mulus C¹ menuju titik sentuh tanah di depan!
        const s = clamp(u / Math.max(0.04, tu), 0, 1);
        const remTime = (tu - u) * LAND_DUR;
        const futRest = this.restHoofWorld(i, this.x + this.vx * remTime, this.z + this.vz * remTime, this.heading);
        const safe = this.clampHoofXZAgainstObstacles(
          futRest.x + sn * leadFwd[i],
          futRest.z + cs * leadFwd[i],
          this.groundY,
          0.12
        );
        const uH = s * s * (3 - 2 * s);
        h.mode = 'swing';
        h.x = lerp(ent.x, safe.x, uH);
        h.z = lerp(ent.z, safe.z, uH);
        const targetGroundY = this.hoofGroundAt(safe.x, safe.z, this.groundY);
        const floatArc = i >= 2 ? Math.sin(s * Math.PI) * 0.055 : 0;
        h.y = lerp(ent.y, targetGroundY, uH) + floatArc;
        h.pitchRad = lerp(ent.pitchRad, 0, uH);
      }
    }

    if (u >= 1) {
      this.specialState = 'none';
      this.specialTimer = 0;
      this.airY = this.groundY;
      this.airVy = 0;
      // Sambungkan mulus ke siklus Gallop pada `phase = 0.23` (HR & HL baru menapak mendorong, FL & FR siap mengayun dari s=0!)
      this.phase = 0.23;
      this.wasMovingCycle = true;
      this.wTrotS = smoothstep(2.20, 3.30, this.speed);
      this.wGallopS = smoothstep(4.35, 5.70, this.speed);
    }
  }

  /* ─────────────────── SIKLUS UTAMA: WALK <-> TROT <-> GALLOP & REIN-BACK PREDIKTIF (MUYBRIDGE) ─────────────────── */
  private stepGroundedPredictiveGaits(dt: number) {
    const spd = this.speed;
    const isReversing = this.signedForwardSpeed < -0.05;
    const turningInPlace = spd < 0.14 && Math.abs(this.turnRate) > 0.28;

    // Label gait saat ini untuk telemetri & postur pengendara
    if (spd < 0.075 && !turningInPlace) {
      this.gaitLabel = this.grazeBlend > 0.5 ? 'graze' : 'idle';
    } else if (isReversing) {
      this.gaitLabel = 'back';
    } else if (spd < 2.65) {
      this.gaitLabel = 'walk';
    } else if (spd < 4.85) {
      this.gaitLabel = 'trot';
    } else {
      this.gaitLabel = 'gallop';
    }

    // Bobot blend mulus antar-gait maju (slew-limited maks 0.90/dtk agar `strikeTime` tidak pernah mengacak fase kaki!)
    const wantWTrot = isReversing ? 0 : smoothstep(2.20, 3.30, spd);
    const wantWGallop = isReversing ? 0 : smoothstep(4.35, 5.70, spd);
    const maxGaitSlew = (spd < 0.06 ? 2.5 : 0.90) * dt;
    this.wTrotS += clamp(wantWTrot - this.wTrotS, -maxGaitSlew, maxGaitSlew);
    this.wGallopS += clamp(wantWGallop - this.wGallopS, -maxGaitSlew, maxGaitSlew);
    const wTrot = this.wTrotS;
    const wGallop = this.wGallopS;
    const wRun = smoothstep(2.0, 5.2, spd);

    // Irama langkah MURNI proporsional terhadap kecepatan gerak kuku sebenarnya (`hoofTravelSpd`),
    // TANPA percepatan frekuensi buatan saat manuver/putar balik (~0.62-0.78 Hz yang tenang & berat)!
    const hoofTravelSpd = Math.hypot(spd, this.turnRate * 0.14);
    const lowSpdStrideScale = clamp(0.56 + 0.44 * (hoofTravelSpd / 2.05), 0.56, 1.0);

    // Biomekanika Kuda Asli:
    //  • Kaki Depan (`dutyFront`) menumpu sedikit lebih lama sebagai penyangga dada;
    //  • Kaki Belakang (`dutyHind`) menumpu lebih singkat & eksplosif sebagai pegas pendorong (hentakan kuat tanpa menjorok jauh ke belakang!)
    const dutyFront = isReversing
      ? 0.66
      : lerp(lerp(0.56, 0.40, wTrot), 0.23, wGallop);
    const dutyHind = isReversing
      ? 0.66
      : lerp(lerp(0.54, 0.35, wTrot), 0.178, wGallop);

    const desiredStanceSweep = isReversing
      ? 0.34
      : lerp(lerp(0.84 * lowSpdStrideScale, 0.88, wTrot), 0.86, wGallop);
    const naturalStrideLen = desiredStanceSweep / dutyFront;
    const freq =
      hoofTravelSpd < 0.075 && !turningInPlace
        ? 0
        : isReversing
        ? clamp(spd / naturalStrideLen, 0.52, 1.15)
        : clamp(hoofTravelSpd / naturalStrideLen, 0.42, 2.35);

    const liftHeight = isReversing
      ? 0.072
      : lerp(lerp(0.14 * clamp(0.65 + 0.35 * lowSpdStrideScale, 0.65, 1.0), 0.21, wTrot), 0.27, wGallop);

    let rawKickImpulse = 0;

    if (spd >= 0.075 || turningInPlace) {
      if (!this.wasMovingCycle) {
        this.wasMovingCycle = true;
        // Mulai pada phase 0.62 agar HL mengangkat langkah pertama dari s=0.000 sedangkan 3 kaki lain menapak kokoh!
        this.phase = isReversing ? 0.12 : 0.62;
      }

      const dirSign = isReversing ? -1 : 1;
      this.phase = (((this.phase + dirSign * freq * dt) % 1) + 1) % 1;

      let groundedCount = 0;
      for (let i = 0; i < 4; i++) if (this.hooves[i].mode === 'stance') groundedCount++;

      for (let i = 0; i < 4; i++) {
        const isFrontLeg = i < 2;
        const legDuty = isFrontLeg ? dutyFront : dutyHind;
        const stanceDuration = legDuty / Math.max(0.5, freq);
        const swingDuration = (1 - legDuty) / Math.max(0.5, freq);

        // Waktu pendaratan kuku `i`: `legPhase = 0` tepat saat `this.phase === strikeTime`!
        const strikeTime = lerp(lerp(STRIKE_WALK[i], STRIKE_TROT[i], wTrot), STRIKE_GALLOP[i], wGallop);
        const legPhase = (((this.phase - strikeTime) % 1) + 1) % 1;
        const h = this.hooves[i];
        h.isStepFix = false;

        const curRest = this.restHoofWorld(i);
        const leftAxX = Math.cos(this.heading);
        const leftAxZ = -Math.sin(this.heading);
        const relLat = (h.x - curRest.x) * leftAxX + (h.z - curRest.z) * leftAxZ;

        const inStanceWindow = legPhase < legDuty;
        const remToStrike = 1 - legPhase;

        // Asimetri Jangkauan Depan vs Belakang:
        //  • Kaki Depan (`i < 2`): seimbang ~53% di depan bahu, ~47% di belakang bahu.
        //  • Kaki Belakang (`i >= 2`): menjangkau JAUH KE BAWAH PERUT (~71% di depan pinggul pada Gallop!) dan menghentak lepas
        //    kompak tepat di belakang bokong (~29% saja = maks ~-0.22m di belakang `hindHipZ`, TIDAK menjorok ke belakang!)
        const maxProtractLeg = isReversing
          ? 0.20
          : isFrontLeg
          ? lerp(lerp(0.44, 0.47, wTrot), 0.48, wGallop)
          : lerp(lerp(0.46, 0.54, wTrot), 0.58, wGallop);
        const leadRatio = isReversing
          ? 0.50
          : isFrontLeg
          ? lerp(0.52, 0.55, wGallop)
          : lerp(0.60, 0.78, wRun);

        // Perencanaan Titik Pijak Pintar (*Committed Foothold Target* untuk Kaki A, B, C, D)
        const updatePredictiveLanding = (sProg: number) => {
          const lockThreshold = Math.abs(this.turnRate) > 0.22 ? 0.44 : 0.72;
          if (sProg >= lockThreshold) {
            h.landLocked = true;
          }
          if (h.landLocked) return;
          const remSwing = (1 - sProg) * swingDuration;
          const yawLeadMul = isFrontLeg ? 1.12 : 0.65;
          const tdYaw = wrapAngle(this.heading + this.turnRate * remSwing * yawLeadMul);
          let tdCx: number;
          let tdCz: number;
          if (!isReversing && Math.abs(this.turnRate) > 0.06) {
            const rArc = spd / this.turnRate;
            tdCx = this.x + rArc * (Math.cos(this.heading) - Math.cos(tdYaw));
            tdCz = this.z + rArc * (Math.sin(tdYaw) - Math.sin(this.heading));
          } else {
            tdCx = this.x + this.vx * remSwing;
            tdCz = this.z + this.vz * remSwing;
          }
          const tdRest = this.restHoofWorld(i, tdCx, tdCz, tdYaw);
          const tdFwdX = isReversing ? -Math.sin(tdYaw) : Math.sin(tdYaw);
          const tdFwdZ = isReversing ? -Math.cos(tdYaw) : Math.cos(tdYaw);
          const turnLeadScale = isFrontLeg ? 1.0 : lerp(1.0, 0.60, smoothstep(0.35, 1.25, Math.abs(this.turnRate)));
          const forwardLead = turningInPlace
            ? 0
            : clamp(leadRatio * spd * stanceDuration * turnLeadScale, 0.03, maxProtractLeg);
          const stepOutLat = isFrontLeg
            ? clamp(this.turnRate * 0.075, -0.09, 0.09)
            : clamp(-this.turnRate * 0.02, -0.03, 0.03);
          const candX = tdRest.x + tdFwdX * forwardLead + Math.cos(tdYaw) * stepOutLat;
          const candZ = tdRest.z + tdFwdZ * forwardLead - Math.sin(tdYaw) * stepOutLat;
          const safeLand = this.clampHoofXZAgainstObstacles(candX, candZ, this.groundY, 0.14);
          h.landX = safeLand.x;
          h.landZ = safeLand.z;
          h.landY = this.hoofGroundAt(h.landX, h.landZ, this.groundY);
          h.landBodyX = tdCx;
          h.landBodyZ = tdCz;
        };

        if (h.mode === 'stance') {
          h.stanceAge += dt;
          // Hanya lepaskan paksa bila kaki terpelintir menyamping saat putar pelan di tempat (TIDAK PERNAH mengacaukan Walk/Run!)
          const pivotUntwist = spd < 0.25 && Math.abs(relLat) > 0.26 && groundedCount >= 3 && h.stanceAge >= 0.12;
          const scheduledLiftoff = !inStanceWindow && remToStrike >= 0.18 && h.stanceAge >= 0.085;

          if (scheduledLiftoff || pivotUntwist) {
            h.mode = 'swing';
            h.liftX = h.x;
            h.liftY = h.y;
            h.liftZ = h.z;
            h.liftBodyX = this.x;
            h.liftBodyZ = this.z;
            h.swingT = 0;
            h.swingStartPhase = legPhase;
            h.swingPhaseSpan = pivotUntwist && inStanceWindow ? Math.max(0.28, 1 - legDuty) : Math.max(0.18, remToStrike);
            h.stanceAge = 0;
            h.landLocked = false;
            groundedCount--;
            updatePredictiveLanding(0);
          } else {
            h.y = this.hoofGroundAt(h.x, h.z, this.groundY);
            h.pitchRad = 0;
            // Saat kaki belakang berada di paruh akhir fase tumpu (`0.42..1.0 * legDuty`), otot panggul menghentak tanah dengan kuat!
            if (!isFrontLeg && !isReversing && legPhase > legDuty * 0.42 && legPhase < legDuty) {
              const uPush = (legPhase - legDuty * 0.42) / Math.max(0.05, legDuty * 0.58);
              rawKickImpulse = Math.max(rawKickImpulse, Math.sin(uPush * Math.PI) * wRun);
            }
          }
        } else {
          // Fase Swing Terkunci-Ketukan (Monotonic Beat-Homing ODE):
          //  • `s` SELALU mulai dari 0.000, naik monoton mulus (`ds > 0`), dan mendarat TEPAT saat `legPhase` mencapai 0.0!
          const effFreq = Math.max(0.45, freq);
          const remPhaseToBeat = inStanceWindow ? 0 : remToStrike;
          const remTimeToBeat = remPhaseToBeat / effFreq;
          const baseRate = 1 / Math.max(0.14, swingDuration);
          const homingRate = remTimeToBeat > dt ? (1 - h.swingT) / remTimeToBeat : baseRate * 1.60;
          const rate = clamp(homingRate, baseRate * 0.50, baseRate * 1.65);
          const s = Math.min(1, h.swingT + rate * dt);
          h.swingT = s;

          if (s >= 0.992 || (inStanceWindow && s >= 0.78)) {
            // Mendarat mulus tepat pada ketukan `legPhase = 0` & kunci 100% di tanah dunia!
            h.mode = 'stance';
            h.x = h.landX;
            h.z = h.landZ;
            h.y = this.hoofGroundAt(h.x, h.z, this.groundY);
            h.pitchRad = 0;
            h.swingT = 0;
            h.stanceAge = 0;
            h.landLocked = false;
            groundedCount++;
          } else {
            updatePredictiveLanding(s);

            // Interpolasi Swing Bebas-Paralaks Dunia (`s * ΔBody + uLeg * ΔLeg`):
            //  • Translasi badan berjalan linear `s` sehingga TIDAK ADA kaki yang terseret ke belakang atau melonjak ke depan akibat v*T_swing!
            //  • Ayunan lokal kaki belakang memakai kurva pegas tendon (`sin(s * π/2)`), menghentak lepas kompak tanpa menjorok ke belakang!
            const smoothS = 0.40 * s + 0.60 * s * s * (3 - 2 * s);
            const hindCatapultS = Math.sin(s * Math.PI * 0.5);
            const uLeg = isFrontLeg || isReversing ? smoothS : lerp(smoothS, hindCatapultS, wRun);

            const dBodyX = h.landBodyX - h.liftBodyX;
            const dBodyZ = h.landBodyZ - h.liftBodyZ;
            const dLegX = (h.landX - h.liftX) - dBodyX;
            const dLegZ = (h.landZ - h.liftZ) - dBodyZ;

            h.x = h.liftX + s * dBodyX + uLeg * dLegX;
            h.z = h.liftZ + s * dBodyZ + uLeg * dLegZ;

            const stepUp = Math.max(0, h.landY - h.liftY);
            const arcPow = isFrontLeg || isReversing ? 0.78 : lerp(0.76, 0.58, wRun);
            const bell = Math.sin(Math.pow(s, arcPow) * Math.PI);
            const legLift = liftHeight * (isFrontLeg || isReversing ? 1.0 : lerp(1.0, 1.24, wRun));
            const baseArc = bell * (legLift + stepUp * 0.55);
            const groundLineY = lerp(h.liftY, h.landY, s);
            const midGround = this.hoofGroundAt(h.x, h.z, this.groundY);
            h.y = Math.max(groundLineY + baseArc, midGround + 0.02 * bell);

            const foldPow = isFrontLeg || isReversing ? 0.72 : lerp(0.70, 0.52, wRun);
            const foldBell = Math.sin(Math.pow(s, foldPow) * Math.PI) * (1 - smoothstep(0.72, 1.0, s));
            const maxFetlockFlick = isFrontLeg ? 0.46 : lerp(0.32, 0.56, wRun);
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
            if (err > 0.21 && activeSwings < 2 && h.stanceAge >= 0.14) {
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
    const wWalk = smoothstep(0.12, 0.85, spd);
    const wTrot = smoothstep(1.85, 2.75, spd);
    const wGallop = smoothstep(4.25, 5.45, spd);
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
      // Fase 1 Ancang-Ancang: merendahkan pinggul mengumpulkan kaki belakang di bawah perut!
      const u = clamp(this.specialTimer / 0.20, 0, 1);
      const coil = Math.sin(u * Math.PI * 0.5) * 0.072;
      s.barrelY = this.groundY + HORSE_DIM.barrelCenterY - coil;
      s.bodyPitchDeg = this.slopePitchDegS - 4.5 * Math.sin(u * Math.PI * 0.5);
      s.bodyRollDeg = this.bodyRollDegS * 0.5;
      s.neckPitchDeg = 44 + 10 * u;
      s.neckYawDeg = this.neckYawDegS * 0.4;
      s.headPitchDeg = 6 - 4 * u;
      s.headYawDeg = this.headYawDegS * 0.4;
      s.headRollDeg = 0;
      s.earPerkDeg = -8;
      s.tailLiftDeg = 36;
      s.tailSwishDeg = 0;
      s.stirrupSwingRad = 0.24;
    } else if (this.specialState === 'jump_push') {
      // Fase 2 Tolakan Kaki Belakang: badan kuda SEDIKIT BERDIRI (+29°) selaras dengan ekstensi dorong kaki belakang!
      const easeU = smoothstep(0, 1, this.jumpPushProgress);
      s.barrelY = this.groundY + HORSE_DIM.barrelCenterY + lerp(-0.072, 0.13, easeU);
      s.bodyPitchDeg = this.slopePitchDegS + lerp(-4.5, 29.0, easeU);
      s.bodyRollDeg = this.bodyRollDegS * 0.3;
      s.spineBendDeg = this.spineBendDegS * 0.3;
      s.neckPitchDeg = lerp(54, 24, easeU);
      s.neckYawDeg = this.neckYawDegS * 0.3;
      s.headPitchDeg = lerp(2, 18, easeU);
      s.headYawDeg = this.headYawDegS * 0.3;
      s.headRollDeg = 0;
      s.earPerkDeg = -10;
      s.tailLiftDeg = 42;
      s.tailSwishDeg = 0;
      s.stirrupSwingRad = lerp(0.24, 0.48, easeU);
    } else if (this.specialState === 'jump') {
      // Fase 3 Melayang & Menukik Halus Menyambut Tanah (`+28°` lepas landas -> `+2°` puncak -> `-14.5°` kaki depan menjulur!)
      const totalAirSpan = this.jumpLaunchVy + Math.sqrt(this.jumpLaunchVy * this.jumpLaunchVy + 2 * GRAVITY * 0.13);
      const uAir = clamp((this.jumpLaunchVy - this.airVy) / Math.max(4.0, totalAirSpan), 0, 1);
      const basculePitch = lerp(28.0, -14.5, smoothstep(0.0, 0.94, uAir));
      const archLift = Math.sin(uAir * Math.PI) * 0.055;
      s.barrelY = this.airY + HORSE_DIM.barrelCenterY + archLift;
      s.bodyPitchDeg = this.slopePitchDegS + basculePitch;
      s.bodyRollDeg = this.bodyRollDegS * 0.35;
      s.spineBendDeg = this.spineBendDegS * 0.25;
      s.neckPitchDeg = 26 + Math.sin(uAir * Math.PI) * 24;
      s.neckYawDeg = this.neckYawDegS * 0.4;
      s.headPitchDeg = lerp(18, -6, uAir);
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
      const walkBob = Math.sin(this.phase * tau * 2) * 0.012;
      const trotBob = Math.abs(Math.sin(this.phase * Math.PI * 2)) * 0.030 - 0.012;
      const gallopBob = Math.sin((this.phase - 0.12) * tau) * 0.052;
      const bobY = wWalk * lerp(lerp(walkBob, trotBob, wTrot), gallopBob, wGallop) + this.hindKickPulse * 0.018;

      const gallopPitchWave = Math.sin((this.phase + 0.08) * tau) * 6.4 - this.hindKickPulse * 1.4;
      const trotPitchWave = Math.sin(this.phase * tau * 2) * 1.1 - this.hindKickPulse * 0.8;
      const stopRearPitch = this.jumpLandDipTimer > 0 ? 0 : this.brakeSquatS * 95;

      s.barrelY = this.groundY + HORSE_DIM.barrelCenterY + bobY - this.brakeSquatS;
      s.bodyPitchDeg =
        this.slopePitchDegS +
        wWalk * lerp(lerp(0.4 * Math.sin(this.phase * tau * 2), trotPitchWave, wTrot), gallopPitchWave, wGallop) +
        stopRearPitch;
      s.bodyRollDeg = this.bodyRollDegS + wWalk * (1 - wGallop) * Math.sin(this.phase * tau) * 1.2;

      // Ayunan Penyeimbang Leher & Kepala (Counter-Scoop + Tarikan Kendali `Ctrl` RDR2):
      const baseNeck = lerp(lerp(32, 27, wTrot), 43, wGallop) - this.brakeSquatS * 140 - this.reinPullBlendS * 7.5;
      const walkNod = Math.sin((this.phase - 0.15) * tau * 2) * 3.2;
      const trotNod = Math.sin(this.phase * tau * 2) * 2.0;
      const gallopScoop = -Math.sin((this.phase + 0.05) * tau) * 7.8;
      const neckWave = wWalk * lerp(lerp(walkNod, trotNod, wTrot), gallopScoop, wGallop);

      // Napas halus & merumput saat berdiri tenang
      const breath = Math.sin(this.simTime * 1.8);
      const activeNeck = baseNeck + neckWave + (1 - wWalk) * breath * 0.7;
      s.neckPitchDeg = lerp(activeNeck, 120 + Math.sin(this.simTime * 2.6) * 2.5, this.grazeBlend);
      s.neckYawDeg = lerp(this.neckYawDegS, Math.sin(this.simTime * 0.9) * 5, this.grazeBlend);

      const activeHeadPitch =
        wWalk * lerp(lerp(walkNod * 0.8, 3, wTrot), 11 - gallopScoop * 0.65, wGallop) +
        (1 - wWalk) * breath * 0.8 -
        this.reinPullBlendS * 11; // dagu merunduk ke dalam saat kendali `Ctrl` ditarik (Rein-Back)!
      s.headPitchDeg = lerp(activeHeadPitch, -18 + Math.sin(this.simTime * 4.2) * 3.5, this.grazeBlend);
      s.headYawDeg = this.headYawDegS;
      s.headRollDeg = clamp(-this.neckYawDegS * 0.14, -6, 6);

      // Telinga: siaga ke depan saat jalan/trot, agak rebah aerodinamis saat gallop kencang
      s.earPerkDeg = lerp(8 + Math.sin(this.simTime * 2.2) * 2, -9, wGallop);

      // Ekor: terangkat & berkibar alami seiring kecepatan
      s.tailLiftDeg = lerp(lerp(6, 20, wTrot), 40, wGallop) + wGallop * Math.sin((this.phase - 0.25) * tau) * 6;
      s.tailSwishDeg =
        lerp(Math.sin(this.simTime * 1.4) * 3.5, Math.sin(this.phase * tau) * 7.5, wWalk) -
        clamp(this.turnRate * 6, -16, 16);

      // Ayunan sanggurdi saat kuda melaju
      s.stirrupSwingRad =
        wWalk * lerp(lerp(0.04, 0.14, wTrot), 0.32 + Math.sin(this.phase * tau) * 0.08, wGallop);
    }

    // Kedipan mata hidup setiap ~4.5 detik
    const blinkCyc = this.simTime % 4.5;
    s.blink = blinkCyc > 4.32 ? Math.sin(((blinkCyc - 4.32) / 0.18) * Math.PI) : 0;

    for (let i = 0; i < 4; i++) {
      s.hooves[i].x = this.hooves[i].x;
      s.hooves[i].y = this.hooves[i].y;
      s.hooves[i].z = this.hooves[i].z;
      s.hooves[i].pitchRad = this.hooves[i].pitchRad;
    }
  }

  /** Terapkan snapshot terinterpolasi (`prevSnap` -> `curSnap`) langsung ke `HorseModel` pada 60–144 Hz! */
  applyToModel(model: HorseModel, alpha = 1) {
    blendHorseSnapshots(this.prevSnap, this.curSnap, alpha, this.renderScratch);
    model.applyLocomotionWorldIK({
      x: this.renderScratch.x,
      z: this.renderScratch.z,
      groundY: this.renderScratch.groundY,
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
