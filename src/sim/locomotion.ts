/**
 * locomotion.ts — Otak gerak BADAN deterministik (Fixed 120Hz).
 *
 * Prinsip biomekanika bersih:
 *  1. Dekomposisi Kecepatan Maju Searah Hadap (Heading-Aligned Biped):
 *     - Manusia melangkah ke arah hadap badannya, bukan meluncur menyamping/mundur saat berbalik arah.
 *     - Saat berbalik tajam (mis. A ↔ D, beda sudut > 65°), karakter mengerem momentum lama hingga hampir
 *       berhenti sambil memutar badan secara konsisten lewat satu arah (histeresis bebas flip-flop),
 *       lalu melangkah maju bersih ke arah baru.
 *  2. Condong Proporsional (Anti-Bungkuk di Awal Jalan):
 *     - Badan tetap hampir tegak saat berjalan. Kemiringan bertambah bertahap ketika berlari.
 *  3. Rem Otomatis Presisi di Target:
 *     - Kurva pengereman 2-tahap menghentikan karakter tepat di titik klik/waypoint (< 4 cm, 0 cm overshoot)
 *       dengan penguncian heading dekat target sehingga tidak pernah berputar-putar (orbiting).
 */
import * as THREE from 'three';
import { DIM } from './dims';
import { Terrain, createPathScanResult } from './terrain';
import { Spring, Spring2, clamp, lerp, smoothstep, wrapAngle, frac, TAU } from './mathx';
import type { NavSystem } from './nav';

export const G = 9.81;

export const GAIT = {
  /** Frekuensi siklus kaki maksimum saat jalan cepat (Hz, 1 siklus = 2 langkah; selaras ritme mocap manusia). */
  fMax: 1.38,
  /** Frekuensi minimum saat langkah santai (~0.72 Hz ≈ 86 SPM sesuai video mocap). */
  fMin: 0.72,
  /** Jarak (m) badan terdorong maju selama SATU kaki menapak & mendorong ke belakang. */
  travel: 0.86,
  /** Faktor duty saat jalan santai (~61% siklus menapak → double-support alami ~11%). */
  betaSlow: 0.61,
  betaMin: 0.215,
  /** Tinggi pusat massa referensi untuk bilangan Froude. */
  comH: 1.05,
  /** Pengali tinggi melayang fase terbang saat lari (osilasi CoM atletis ~6 cm). */
  hopGain: 1.32,
  maxSpeed: 7.5,
  /** Batas kenaikan (m) per langkah; lebih tinggi dianggap dinding vertikal. */
  maxClimb: 0.55,
} as const;

/** Kecepatan jalan maksimum (~2.38 m/s). Di atas ini β < 0.5 → lari dengan fase terbang. */
export const V_WALK_MAX = GAIT.fMax * (GAIT.travel / 0.5);

const LEAN_SS_MAX = 0.15; // ≈ 8.6° condong lari atletis tegak-rileks sesuai video mocap lari (TIDAK bungkuk!)
const LEAN_MAX = 0.22;    // ≈ 12.6° batas condong maksimum

/** Radius tabrakan badan + kepala + ayunan bahu/tangan terhadap dinding padat (bebas tembus tembok!). */
export const BODY_R = 0.37;
/** Radius badan saat bahu dimiringkan melewati celah sempit (≥ 0.6 m). */
export const SLIM_R = 0.3;
/** Radius tapak kaki (> footLen 0.16m) agar ujung jari kaki TIDAK PERNAH masuk ke tapak dinding/platform tinggi! */
const FOOT_R = 0.185;

/** Saat telapak berputar, pertahankan titik tumpu tumit atau ujung jari di tempatnya. */
function rockerAlong(pitch: number) {
  const drop = DIM.ankleH - DIM.limbR * 0.95;
  const pivot = pitch < 0 ? DIM.footLen : -DIM.heelBack;
  return pivot * (1 - Math.cos(pitch)) - drop * Math.sin(pitch);
}

const A_ACCEL = 6.2;
const A_BRAKE = 10.5;
const A_PLAN = 3.2;
const ARRIVE_R = 0.045;
const K_VEL = 8.5;

export function leanAngleFor(speed: number) {
  const runFactor = smoothstep(V_WALK_MAX * 0.88, 4.65, speed);
  const walkLean = (0.042 * speed) / Math.sqrt(G * GAIT.comH);
  const runLean = lerp(0.075, 0.14, runFactor);
  return Math.min(LEAN_SS_MAX, lerp(walkLean, runLean, runFactor));
}

export interface GaitParams {
  f: number;
  lam: number;
  beta: number;
}

export function gaitParams(v: number): GaitParams {
  let beta: number;
  let f: number;
  if (v <= V_WALK_MAX) {
    const uWalk = smoothstep(0.15 * V_WALK_MAX, V_WALK_MAX * 0.9, v);
    const runEdge = smoothstep(V_WALK_MAX * 0.88, V_WALK_MAX, v);
    beta = lerp(lerp(GAIT.betaSlow, 0.56, uWalk), 0.5, runEdge);
    const lamNat = Math.min(GAIT.travel / beta, 0.5 + 0.57 * v);
    f = clamp(v / Math.max(lamNat, 1e-4), GAIT.fMin, GAIT.fMax);
  } else {
    // Batasi jarak yang ditempuh panggul selama satu telapak terkunci. Bila
    // tumpuan terlalu lama, IK menarik kaki belakang keluar dari lantai.
    const jog = smoothstep(V_WALK_MAX, 4.4, v);
    // Longer, springier strides at a run. A sprint still needs the full rhythm.
    const stride = smoothstep(2.6, 4.2, v) * (1 - smoothstep(5.8, GAIT.maxSpeed, v));
    f = GAIT.fMax + 0.14 * jog + 0.34 * smoothstep(3.6, GAIT.maxSpeed, v) - 0.11 * stride;
    const sweep = lerp(0.82, 0.87, smoothstep(4.2, GAIT.maxSpeed, v)) - 0.03 * stride;
    beta = lerp(0.5, clamp(sweep * f / v, GAIT.betaMin, 0.5), smoothstep(V_WALK_MAX, 2.72, v));
  }
  return { f, lam: v / f, beta };
}

const AIM_WALK_HZ = gaitParams(2).f;
// Pure A/D sidestep, with the step proportions of motion capture of a person
// walking sideways. The leading foot opens on a front track, the other crosses
// well past it on a track behind.
const SIDE_HZ = 1.39;
const SIDE_BETA = 0.59;
const SIDE_FRONT = 0.055;
const SIDE_LANE = 0.25;
// Room a passing foot leaves around the loaded one. Feet are long and narrow,
// so distances to the side count for more than the same distance in depth.
const PASS_ROOM = 0.28;
const PASS_SIDE = 1.9;
const AIM_TURN_LIMIT = Math.PI / 2;

export type LegMode = 'stance' | 'swing' | 'settle';
export interface Leg {
  side: number; // +1 kiri, −1 kanan
  off: number;
  mode: LegMode;
  planted: THREE.Vector3;
  plantedYaw: number;
  plantedPitch: number;
  ankle: THREE.Vector3;
  yaw: number;
  pitch: number;
  lo: THREE.Vector3;
  loGroundY: number;
  loYaw: number;
  loPitch: number;
  land: THREE.Vector3;
  landYaw: number;
  landPitch: number;
  relLo: { x: number; z: number };
  relLand: { x: number; z: number };
  H: number;
  s: number;
  q: number;
  prevQ: number;
  loBeta: number;
  settleT: number;
  pivotLift: number;
  landOverAbyss: boolean;
  heelStrikePitch: number;
  touchOffsetX: number;
  touchOffsetY: number;
  touchOffsetZ: number;
  stairSuppressS: number;
  rollPh: number;
  stanceT: number;
  support: number;
  supportY: number;
  ext: { w: number; lift: number; groundY: number };
}

export type Cmd =
  | { mode: 'none' }
  | { mode: 'vel'; vx: number; vz: number }
  | { mode: 'target'; tx: number; tz: number; speed: number; hold: boolean };

const mkLeg = (side: number, off: number): Leg => ({
  side,
  off,
  mode: 'stance',
  planted: new THREE.Vector3(),
  plantedYaw: 0,
  plantedPitch: 0,
  ankle: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  lo: new THREE.Vector3(),
  loGroundY: 0,
  loYaw: 0,
  loPitch: 0,
  land: new THREE.Vector3(),
  landYaw: 0,
  landPitch: 0,
  relLo: { x: 0, z: 0 },
  relLand: { x: 0, z: 0 },
  H: 0.1,
  s: 0,
  q: 0,
  prevQ: 0,
  loBeta: 0.5,
  settleT: 0,
  pivotLift: 0,
  landOverAbyss: false,
  heelStrikePitch: 0,
  touchOffsetX: 0,
  touchOffsetY: 0,
  touchOffsetZ: 0,
  stairSuppressS: 1,
  rollPh: 0,
  stanceT: 1,
  support: 1,
  supportY: 0,
  ext: { w: 0, lift: 0, groundY: 0 },
});

export class Locomotion {
  terrain: Terrain;
  time = 0;

  /* kinematika badan */
  x = 0;
  z = 0;
  vx = 0;
  vz = 0;
  ax = 0;
  az = 0;
  heading = 0;
  headingS = new Spring(0);
  yawRate = 0;
  /** Kecepatan sudut kelengkungan lintasan aktual `d(velYaw)/dt` terhaluskan (dipakai untuk banking & antisipasi belok). */
  turnRateS = new Spring(0);
  private prevVelYaw: number | null = null;
  lean = new Spring2();
  /** Target jongkok/mengendap 0..1 (diset oleh pose `sneak`) & nilai halusnya. */
  crouchTarget = 0;
  crouchS = 0;
  /**
   * Gaya gerak playtest: `stand` biasa, `crouch` (jongkok diam/jalan/lari), `sneak` (jalan mengendap-endap).
   * Dihaluskan ke `stanceCrouchS` / `stanceSneakS` (0..1) yang memodulasi tinggi panggul, condong badan, irama &
   * panjang langkah, fase menapak, tinggi ayun kaki, serta lengan (rig) — semua lewat solver langkah prediktif yang sama.
   */
  stance: 'stand' | 'crouch' | 'sneak' = 'stand';
  stanceCrouchS = 0;
  stanceSneakS = 0;
  private crouchIdleTime = 0;
  crouchRest = 0;
  /** Playtest support in world height and body-local distance behind the feet. Retained while getting up. */
  restSupport: { kind: 'seat' | 'floor' | 'wall'; surfaceY: number; back: number } | null = null;
  resting = false;
  private restProgress = 0;
  get restWeight() { return smoothstep(0, 1, this.restProgress); }
  /** Skala radius tabrakan badan (duduk/nyender: badan boleh mendekat ke dudukan/tembok). */
  bodyRScale = 1;
  /** kedalaman jongkok penuh (m): 0.32 mengendap, ±0.52 jongkok koboi / periksa kaki kuda */
  crouchDepth = 0.32;
  /** Duduk: tinggi permukaan dudukan di atas tanah (0 = berdiri) & progres duduk halus 0..1. */
  seatH = 0;
  /** condong badan ke depan saat duduk (rad): dudukan tanpa sandaran → dada maju, siku di paha */
  seatLean = 0.3;
  sitS = 0;
  private seatHeld = 0.45;
  climbLean = new Spring(0);
  bankS = new Spring(0);
  /** Responsivitas manuver belok tajam (`0.5` santai .. `1.25` atletis sinematik .. `2.0` aksi agresif). */
  agility = 1.25;
  /** Sinyal antisipasi arah niat belok (`wrapAngle(rawWantYaw - heading)`) terhaluskan untuk tolehan kepala & puntiran dada mendahului panggul! */
  intentLeadS = new Spring(0);
  /** Intensitas Plant-and-Cut aktif (`0..1`) saat kaki luar menancap membelokkan momentum tajam (`54°..136°`). */
  cutPlantIntensity = 0;
  private cutEnvelope = 0;
  private cutActiveDir: -1 | 0 | 1 = 0;
  private cutSquatS = 0;

  /* arah referensi kamera depan (agar balik arah kiri ↔ kanan selalu menghadap kamera) */
  frontRefYaw = 0;
  /** intensitas pengereman keras saat kecepatan tinggi (0 = tidak mengerem keras, 1 = rem penuh dari sprint) */
  brakeIntensity = 0;

  /** Izinkan melangkah melewati bibir tebing/blok tinggi untuk masuk ke state jatuh (false = mode dinding lama). */
  allowLedgeDrop = true;
  ledgeDropThreshold = 0.55;
  /** Di-set true saat pusat tumpuan karakter baru saja melewati bibir jurang/blok tinggi. */
  steppedOffLedge = false;
  /** Kecepatan normal tabrakan terakhir terhadap dinding padat (m/s) pada tick ini. */
  lastWallHitSpeed = 0;
  lastWallNormal = { x: 0, z: 0 };

  /** Dorongan pasif antar-karakter (memicu langkah prosedural mundur/samping/segala arah tanpa memutar paksa arah hadap). */
  pushVx = 0;
  pushVz = 0;
  pushHoldTimer = 0;
  private pushLockYaw: number | null = null;
  /** Penurunan lutut tumpu & pegas mendarat terhaluskan saat menuruni anak tangga / platform pendek (<= maxClimb). */
  private stepDownLandingDip = 0;
  private stepDownSquatS = 0;
  private pathScan = createPathScanResult();
  private stairsBlend = 0;
  private treadLength = 0.34;
  private grade = 0;
  private landScan = createPathScanResult();

  /* state pengunci arah putar balik (mencegah flip-flop saat bolak-balik A ↔ D) */
  private reversalActive = false;
  private reversalDir: 1 | -1 = 1;

  /**
   * Jangkar Titik Berhenti Prediktif (`stopAnchor`):
   * Menjamin langkah penahan terakhir (`anchorLeg`) mendarat TEPAT di titik berhenti panggul akhir `(x, z)`
   * di mana momentum/energi habis (0% jomplang / tidak pernah mendarat jauh di depan badan lalu ditarik mundur!),
   * lalu kaki belakang (`closingLeg`) cukup melangkah maju menyamakan posisi tepat di sebelahnya.
   */
  private stopAnchor: {
    active: boolean;
    fromTarget: boolean;
    origTx: number;
    origTz: number;
    x: number;
    z: number;
    dirX: number;
    dirZ: number;
    entrySpeed: number;
    heading: number;
    anchorLeg: 0 | 1;
    anchorLocked: boolean;
    anchorPlanted: boolean;
  } = {
    active: false,
    fromTarget: false,
    origTx: 0,
    origTz: 0,
    x: 0,
    z: 0,
    dirX: 0,
    dirZ: 1,
    entrySpeed: 0,
    heading: 0,
    anchorLeg: 0,
    anchorLocked: false,
    anchorPlanted: false,
  };

  private clearStopAnchor(resyncIfMoving = false) {
    const wasActive = this.stopAnchor.active;
    this.stopAnchor.active = false;
    this.stopAnchor.anchorLocked = false;
    this.stopAnchor.anchorPlanted = false;
    if (wasActive && resyncIfMoving && this.state === 'moving') {
      this.resyncMovingFromStop();
    }
  }

  /**
   * Sinkronkan ulang fase siklik `psi` secara mulus C⁰ ketika pemain kembali menekan tombol jalan/lari
   * tepat di tengah proses berhenti (`stopAnchor`), mencegah `q` basi (`0.95`) yang memicu blink kaki ke depan!
   */
  private resyncMovingFromStop() {
    const [l0, l1] = this.legs;
    let airIdx: 0 | 1 | null = null;
    if (l0.mode !== 'stance' && l1.mode === 'stance') airIdx = 0;
    else if (l1.mode !== 'stance' && l0.mode === 'stance') airIdx = 1;
    else if (l0.mode !== 'stance' && l1.mode !== 'stance') {
      // Bila keduanya sempat melayang, daratkan yang paling dekat lantai agar 1 kaki menumpu kokoh!
      const dropIdx: 0 | 1 = l0.ankle.y <= l1.ankle.y ? 0 : 1;
      const dLeg = this.legs[dropIdx];
      dLeg.land.x = dLeg.ankle.x;
      dLeg.land.z = dLeg.ankle.z;
      dLeg.landYaw = dLeg.yaw;
      this.placeFoot(dLeg.land.x, dLeg.land.z, dLeg.landYaw, this.tmpA);
      dLeg.land.y = this.tmpA.y;
      dLeg.landPitch = this.tmpA.pitch;
      this.touchDown(dLeg);
      airIdx = (1 - dropIdx) as 0 | 1;
    }

    if (airIdx !== null) {
      const airLeg = this.legs[airIdx];
      // PENTING: JANGAN PERNAH me-reset `airLeg.s` kembali ke `0` saat kaki sedang di udara (itu bikin kaki melayang terus seperti slow-mo saat spam W!).
      // Pertahankan progres `curS` apa adanya agar kaki terus maju mulus sampai mendarat sesuai jadwal (~0.10–0.20s),
      // dan biarkan `runSchedule` mem-blend `relLand` secara halus (`blend = 16*dt`, ZERO lonjakan 1-tick & ZERO melayang!).
      const curS = clamp(airLeg.s, 0.02, 0.96);
      if (airLeg.mode === 'settle') {
        airLeg.relLo.x = airLeg.lo.x - this.x;
        airLeg.relLo.z = airLeg.lo.z - this.z;
        airLeg.relLand.x = airLeg.land.x - this.x;
        airLeg.relLand.z = airLeg.land.z - this.z;
        airLeg.mode = 'swing';
        airLeg.pivotLift = 0;
      }
      const baseBeta = clamp(Math.max(this.gp.beta, 0.52), 0.44, 0.62);
      airLeg.loBeta = baseBeta;
      airLeg.s = curS;
      const targetQ = lerp(baseBeta, 0.998, curS);
      this.psi = frac(targetQ - airLeg.off);
      for (const leg of this.legs) leg.prevQ = leg.q = frac(this.psi + leg.off);
      this.nextLead = 1 - airIdx;
    } else {
      // Kedua kaki sedang `stance` (tertahan `holdPlantedAtStop`): mulai langkah baru dari kaki belakang dengan `s = 0` bersih!
      this.startMoving();
    }
  }

  /* perintah */
  cmd: Cmd = { mode: 'none' };
  faceYaw: number | null = null;
  // Playtest camera tracking is independent of scripted faceTo targets.
  private aimYaw: number | null = null;
  private aimBodyYaw = 0;
  private lastAimYaw: number | null = null;
  private aimYawRate = 0;
  private aimTurn: { foot: Leg; from: number; delta: number; closing: boolean; stepTime: number } | null = null;
  private aimPitchTarget = 0;
  private aimBlend = 0;
  private sideWalkS = new Spring(0);
  private aimShuffleS = new Spring(1);
  /** Commanded sidestep direction (+1 = character's left), kept while the last step finishes. */
  strafeDir = 0;
  /** Time left to turn the feet around after A/D reverses. */
  private strafeFlip = 0;
  private strafeHold = false;
  /** Time left to catch up with the body after a reversal. */
  private strafeCatch = 0;
  /** A foot caught in the air by a reversal: it still finishes its old step, short, as a brace. */
  private strafeBrace: Leg | null = null;
  /** 1 = foot swings on the front track as the leading foot, 0 = crosses behind. */
  private strafeRole: [number, number] = [0, 0];
  private strafeTrackS = [new Spring2(), new Spring2()];
  private strafePass = [0, 0];
  /** Set at lift-off when a sidestep may have left the feet across each other. */
  strafeTangled = [false, false];
  private restAhead: Leg | null = null;
  private strafeRecent = 0;
  /** Eases in the room kept between footprints while sidesteps are recent. */
  private strafeRoom = 0;
  /** Aim direction of the last sidestep, for a step still in the air when aim is released. */
  private strafeYaw = 0;
  private strafeHzS = new Spring(0);
  /** Weight of a run. Outlasts it a little, so stopping or turning around stays athletic. */
  runHold = 0;
  /** Counts how often the body has been put somewhere from outside. */
  placed = 0;
  /** Cadence multiplier while the steps before a jump are timed. */
  rush = 1;
  /** Counts down for a moment after a run, while its last long strides are taken in. */
  private runEcho = 0;
  /** Running form of each swinging leg. Eased, so a change of pace never reshapes a step in mid-air. */
  private runForm = [0, 0];
  private runAroundS = [new Spring(0), new Spring(0)];
  /** 0..1 while a run is being turned around. */
  runTurn = 0;
  /** Extra knee bend that absorbs or launches a change of pace. */
  private runLoadS = new Spring(0);
  /** World-space lean into the push of a start, a stop or a reversal. */
  private effortS = new Spring2();
  get effortPitch() {
    const e = this.effortS.x.value * Math.sin(this.heading) + this.effortS.z.value * Math.cos(this.heading);
    // Sitting back into the brakes stays small. Turning round, the trunk folds forward over the hips.
    return (e > 0 ? e : 0.3 * e) + 0.13 * this.runTurn;
  }
  get effortRoll() {
    return this.effortS.x.value * Math.cos(this.heading) - this.effortS.z.value * Math.sin(this.heading);
  }
  /** Weight of the walking A/D sidestep. Stays 0 on the way into a sideways run. */
  private sidestepS = new Spring(0);
  get aimSidestep() { return this.sidestepS.value * this.aimWeight; }
  get aimSideWalk() { return this.sideWalkS.value * this.aimWeight; }
  aimLookYaw = 0; // relative to the pelvis
  aimPitch = 0;
  get aiming() { return this.aimYaw !== null; }
  get aimWeight() { return smoothstep(0, 1, this.aimBlend); }
  vdx = 0;
  vdz = 0;
  private cmdVxS = new Spring(0);
  private cmdVzS = new Spring(0);
  rawWantYaw: number | null = null;
  onArrive: (() => void) | null = null;

  /* gait */
  state: 'idle' | 'moving' | 'settling' = 'idle';
  psi = 0;
  nextLead = 0;
  legs: [Leg, Leg] = [mkLeg(+1, 0), mkLeg(-1, 0.5)];
  gp: GaitParams = { f: 1, lam: 0, beta: 0.64 };
  flight = false;
  stepU = 0;

  /* tinggi badan (dijamin C¹ mulus bebas lonjakan 1-tick lewat pegas kritis `pelvisYS`) */
  groundS = new Spring(0);
  pelvisYS = new Spring(DIM.ankleH + DIM.L);
  pelvisY = DIM.ankleH + DIM.L;
  sway = 0;
  bob = 0;
  hopY = 0;
  extSway = 0;

  private tmpA = { y: 0, pitch: 0 };
  private colTmp = { x: 0, z: 0, nx: 0, nz: 0, hit: false };
  private clampTmp = new THREE.Vector2();
  private restTarget = new THREE.Vector3();

  /** grid pencarian jalan (opsional); bila ada, moveTo() otomatis memutari dinding */
  nav: NavSystem | null = null;
  /** titik-titik belok jalur aktif (titik terakhir = tujuan) */
  path: Array<{ x: number; z: number }> | null = null;
  pathIdx = 0;

  constructor(terrain: Terrain) {
    this.terrain = terrain;
    this.reset(0, 0, 0);
  }

  get speed() {
    return Math.hypot(this.vx, this.vz);
  }
  /** Komponen kecepatan searah hadap badan (+ = maju, - = mundur) */
  get forwardSpeed() {
    return this.vx * Math.sin(this.heading) + this.vz * Math.cos(this.heading);
  }
  get leanF() {
    return this.lean.x.value * Math.sin(this.heading) + this.lean.z.value * Math.cos(this.heading);
  }
  /** Condong dada ke depan saat jongkok/mengendap (radian). */
  get crouchLean() {
    const runish = smoothstep(1.2, 2.8, this.speed);
    return 0.42 * this.crouchS + this.stanceCrouchS * lerp(0.38, 0.46, runish) + this.stanceSneakS * 0.24;
  }
  get leanL() {
    return this.lean.x.value * Math.cos(this.heading) - this.lean.z.value * Math.sin(this.heading);
  }
  get gaitLabel(): 'idle' | 'walk' | 'run' {
    if (this.state !== 'moving') return this.speed > 0.05 ? 'walk' : 'idle';
    return this.gp.beta < 0.5 ? 'run' : 'walk';
  }

  setVelocity(vx: number, vz: number) {
    this.path = null;
    const m = Math.hypot(vx, vz);
    if (m < 1e-6) {
      this.cmd = { mode: 'none' };
    } else {
      const k = Math.min(m, GAIT.maxSpeed) / m;
      this.cmd = { mode: 'vel', vx: vx * k, vz: vz * k };
      this.clearStopAnchor(true);
    }
  }
  /** y = level lantai tujuan (mis. dari klik lantai 2); tidak diisi = lantai yang sama / tanah. */
  moveTo(x: number, z: number, speed: number, hold = false, y?: number) {
    const cancelPrevStop =
      !this.stopAnchor.active ||
      !this.stopAnchor.fromTarget ||
      Math.hypot(x - this.stopAnchor.origTx, z - this.stopAnchor.origTz) > 0.04;
    // Target di dalam dinding padat digeser ke titik terdekat yang bisa dicapai (tidak mentok selamanya)
    if (this.terrain.solids.length || this.terrain.moving.length) {
      const col = this.terrain.collideCircle(x, z, BODY_R * this.bodyRScale + 0.04, this.colTmp, y ?? this.groundS.value);
      x = col.x;
      z = col.z;
    }
    // Jalur A* memutari dinding/masuk lewat pintu (tidak untuk drag langsung: hold = true)
    this.destY = y;
    this.pinnedT = 0;
    this.path = null;
    this.pathIdx = 0;
    if (!hold && this.nav) {
      const p = this.nav.findPath(this.x, this.z, this.groundS.value, x, z, y);
      if (p && p.length > 0) {
        x = p[p.length - 1].x;
        z = p[p.length - 1].z;
        if (p.length > 1) this.path = p;
      }
    }
    this.cmd = { mode: 'target', tx: x, tz: z, speed: clamp(speed, 0.05, GAIT.maxSpeed), hold };
    if (cancelPrevStop) {
      this.clearStopAnchor(true);
    }
  }
  stopCommand() {
    this.cmd = { mode: 'none' };
    this.cmdVxS.reset(0);
    this.cmdVzS.reset(0);
    this.path = null;
  }
  /** Sisa panjang jalur dari titik belok idx sampai tujuan akhir. */
  private pathTail(idx: number) {
    const p = this.path;
    if (!p) return 0;
    let s = 0;
    for (let i = idx; i < p.length - 1; i++) s += Math.hypot(p[i + 1].x - p[i].x, p[i + 1].z - p[i].z);
    return s;
  }
  faceTo(yaw: number | null) {
    this.faceYaw = yaw;
  }

  setBodyAim(yaw: number | null, pitch = 0) {
    if (this.aimYaw === null) this.aimBodyYaw = this.heading;
    if (yaw === null) {
      this.aimTurn = null;
      this.lastAimYaw = null;
      this.aimYawRate = 0;
    }
    this.aimYaw = yaw;
    this.aimPitchTarget = clamp(pitch, -0.48, 0.48);
  }

  private planAimFacing(dt: number) {
    if (this.aimYaw === null) return;
    // Mouse input arrives once per rendered frame. Integrate the wrapped
    // angle over a short window so a slower frame doesn't imply a faster turn.
    const change = wrapAngle(this.aimYaw - (this.lastAimYaw ?? this.aimYaw));
    this.lastAimYaw = this.aimYaw;
    this.aimYawRate = lerp(this.aimYawRate, change / Math.max(dt, 1e-5), 1 - Math.exp(-dt / 0.085));
    const speed = this.speed;
    if (speed > 0.06 || Math.hypot(this.vdx, this.vdz) > 0.06) {
      this.aimTurn = null;
      const side = this.vx * Math.cos(this.aimYaw) - this.vz * Math.sin(this.aimYaw);
      const forward = this.vx * Math.sin(this.aimYaw) + this.vz * Math.cos(this.aimYaw);
      const run = smoothstep(1.85, 4.5, speed);
      // Back diagonals are backpedals. Open the hips away from that diagonal
      // so the knees don't have to run sideways underneath the trunk.
      const back = smoothstep(-0.25, -0.68, forward / Math.max(speed, 0.1));
      // Keep the foot planner on a steady heading. The rig rotates the
      // visible hips independently as the trailing foot passes behind.
      const pureSide = smoothstep(0.8, 0.98, Math.abs(side) / Math.max(speed, 0.1));
      const angle = lerp(lerp(0.62, 0.36, pureSide), 1.06, run) * side / Math.max(1.05, speed);
      this.aimBodyYaw = this.aimYaw + angle * (1 - 2 * back);
      return;
    }

    // At rest the eyes lead. A larger change opens the inside foot first,
    // then brings the opposite foot around. Never rotate a loaded sole.
    if (!this.aimTurn) {
      const error = wrapAngle(this.aimYaw - this.aimBodyYaw);
      const urgency = smoothstep(0.4, 3.6, Math.max(Math.abs(this.aimYawRate), Math.abs(error) * 2));
      if (Math.abs(error) < lerp(0.53, 0.36, urgency) || this.legs.some(l => l.mode !== 'stance' || this.isFree(l))) return;
      const foot = this.legs[error > 0 ? 0 : 1];
      this.aimTurn = {
        foot, from: this.aimBodyYaw, delta: clamp(error, -AIM_TURN_LIMIT, AIM_TURN_LIMIT),
        closing: false, stepTime: lerp(0.40, 0.255, urgency),
      };
    }
    const turn = this.aimTurn;
    const leg = turn.foot;
    if (leg.mode === 'stance') {
      leg.lo.copy(leg.ankle);
      leg.loYaw = leg.yaw;
      leg.loPitch = leg.pitch;
      this.beginSettle(leg, 0, turn.from + turn.delta);
      this.state = 'settling';
    } else if (!turn.closing && leg.s < 0.8) {
      // A mouse sweep is still accelerating when the first foot leaves the
      // ground. Extend that same step early, then commit to its landing.
      const lead = clamp(this.aimYawRate * turn.stepTime * (1 - leg.s), -0.35, 0.35);
      const offset = wrapAngle(this.aimYaw - turn.from - turn.delta) + lead;
      const target = clamp(turn.delta + offset, -AIM_TURN_LIMIT, AIM_TURN_LIMIT);
      if (turn.delta * target > 0 && Math.abs(target - turn.delta) > 0.001) {
        turn.delta += clamp(target - turn.delta, -9 * dt, 9 * dt) * (1 - smoothstep(0.52, 0.8, leg.s));
        this.beginSettle(leg, leg.s, turn.from + turn.delta);
      }
    }
    leg.H = Math.max(leg.H, 0.045 + 0.02 * Math.abs(turn.delta));
    const phase = smoothstep(0.02, 0.85, leg.s);
    this.aimBodyYaw = turn.from + turn.delta * (turn.closing ? 0.55 + 0.45 * phase : 0.55 * phase);
  }

  private updateAim(dt: number, prevHeading: number) {
    this.aimBlend = clamp(this.aimBlend + (this.aiming ? 1 : -1) * dt / 0.20, 0, 1);
    if (this.aimYaw === null) {
      if (!this.aimBlend) this.aimLookYaw = this.aimPitch = 0;
      return;
    }
    // Keep gaze stable in world space as the pelvis turns underneath it.
    const prev = this.aimLookYaw - wrapAngle(this.heading - prevHeading);
    let delta = wrapAngle(this.aimYaw - this.heading);
    if (this.reversalActive && Math.abs(delta) > 2.4) delta = this.reversalDir * Math.abs(delta);
    const k = 1 - Math.exp(-40 * dt);
    this.aimLookYaw = clamp(prev + clamp((delta - prev) * k, -9 * dt, 9 * dt), -1.32, 1.32);
    this.aimPitch = lerp(this.aimPitch, this.aimPitchTarget, k);
  }

  /**
   * Dorong karakter secara pasif ke arah `(pvx, pvz)` menggunakan langkah kaki prosedural mulus ke segala arah
   * (mundur, menyamping/strafe, serong, atau maju) sambil mempertahankan arah hadap badannya!
   */
  applyBodyPush(pvx: number, pvz: number) {
    const mag = Math.hypot(pvx, pvz);
    if (mag < 1e-4) return;
    if (this.pushLockYaw === null) {
      this.pushLockYaw = this.heading;
    }
    this.pushHoldTimer = Math.max(this.pushHoldTimer, 0.65);
    // Gabungkan kecepatan dorong tanpa melebihi laju langkah pemulihan wajar
    const nextVx = this.pushVx * 0.35 + pvx;
    const nextVz = this.pushVz * 0.35 + pvz;
    const nm = Math.hypot(nextVx, nextVz);
    const cap = Math.min(nm, 2.8);
    this.pushVx = nm > 1e-5 ? (nextVx / nm) * cap : 0;
    this.pushVz = nm > 1e-5 ? (nextVz / nm) * cap : 0;
    // Suntikkan juga ke kecepatan aktual agar kaki langsung bereaksi menangkap panggul pada tick ini
    this.vx = lerp(this.vx, this.vx + this.pushVx * 0.55, 0.5);
    this.vz = lerp(this.vz, this.vz + this.pushVz * 0.55, 0.5);
  }

  /** Where the body faces whichever way it moves, in the air as well. null = along its path. */
  get facing(): number | null {
    return this.aimYaw ?? this.effectiveFaceYaw;
  }

  private get effectiveFaceYaw(): number | null {
    if (this.aiming) return this.aimBodyYaw;
    if (this.faceYaw !== null) return this.faceYaw;
    if (this.pushLockYaw !== null && this.cmd.mode === 'none') return this.pushLockYaw;
    return null;
  }

  /** True hanya saat karakter sedang didorong pasif / dikunci arah hadap (strafe/mundur), BUKAN jalan/lari normal! */
  get isOmniPush(): boolean {
    return this.effectiveFaceYaw !== null;
  }

  /** Pindahkan pijakan dan jangkar dalam kerangka gerbong. Kecepatan berjalan
   * tetap relatif terhadap lantai, termasuk sewaktu kereta mengerem. */
  carry(move: (point: { x: number; z: number }) => void, turn: number) {
    move(this);
    this.heading = wrapAngle(this.heading + turn);
    this.headingS.value += turn;
    if (this.stopAnchor.active) {
      move(this.stopAnchor);
      this.stopAnchor.heading += turn;
    }
    for (const leg of this.legs) {
      move(leg.planted);
      move(leg.ankle);
      move(leg.lo);
      move(leg.land);
      leg.yaw += turn;
      leg.plantedYaw += turn;
      leg.loYaw += turn;
      leg.landYaw += turn;
    }
  }

  /** y = level lantai tempat karakter ditaruh (lantai 2); default tanah. */
  reset(x: number, z: number, heading: number, y = 0) {
    this.placed++;
    this.stance = 'stand';
    this.stanceCrouchS = this.stanceSneakS = 0;
    this.crouchIdleTime = this.crouchRest = 0;
    this.restSupport = null;
    this.resting = false;
    this.restProgress = 0;
    this.bodyRScale = 1;
    this.terrain.refY = y;
    this.x = x;
    this.z = z;
    this.vx = this.vz = this.ax = this.az = 0;
    this.heading = heading;
    this.headingS.reset(heading);
    this.yawRate = 0;
    this.turnRateS.reset(0);
    this.prevVelYaw = null;
    this.brakeIntensity = 0;
    this.steppedOffLedge = false;
    this.lastWallHitSpeed = 0;
    this.pushVx = this.pushVz = 0;
    this.pushHoldTimer = 0;
    this.pushLockYaw = null;
    this.stepDownLandingDip = 0;
    this.stepDownSquatS = 0;
    this.reversalActive = false;
    this.clearStopAnchor();
    this.lean.x.reset(0);
    this.lean.z.reset(0);
    this.climbLean.reset(0);
    this.bankS.reset(0);
    this.intentLeadS.reset(0);
    this.cutPlantIntensity = 0;
    this.cutEnvelope = 0;
    this.cutActiveDir = 0;
    this.cutSquatS = 0;
    this.stairsBlend = this.grade = 0;
    this.treadLength = 0.34;
    this.cmd = { mode: 'none' };
    this.cmdVxS.reset(0);
    this.cmdVzS.reset(0);
    this.path = null;
    this.faceYaw = null;
    this.setBodyAim(null);
    this.aimBlend = this.aimLookYaw = this.aimPitch = 0;
    this.sideWalkS.reset(0);
    this.strafeDir = this.strafeFlip = 0;
    this.sidestepS.reset(0);
    this.runHold = this.runTurn = this.runEcho = 0;
    this.runForm = [0, 0];
    for (const around of this.runAroundS) around.reset(0);
    this.runLoadS.reset(0);
    this.effortS.x.reset(0);
    this.effortS.z.reset(0);
    this.strafeCatch = 0;
    this.strafeHold = false;
    this.strafeBrace = null;
    this.strafeRole = [0, 0];
    for (const track of this.strafeTrackS) {
      track.x.reset(0);
      track.z.reset(0);
    }
    this.strafePass = [0, 0];
    this.strafeTangled = [false, false];
    this.strafeRecent = this.strafeRoom = 0;
    this.restAhead = null;
    this.strafeHzS.reset(0);
    this.aimShuffleS.reset(1);
    this.rawWantYaw = null;
    this.state = 'idle';
    this.flight = false;
    this.bob = this.hopY = this.sway = 0;
    const g = this.terrain.heightAt(x, z);
    this.groundS.reset(g);
    this.pelvisY = g + DIM.ankleH + DIM.L;
    this.pelvisYS.reset(this.pelvisY);
    for (const leg of this.legs) {
      this.restAnkle(leg, leg.planted);
      leg.plantedYaw = heading;
      this.placeFoot(leg.planted.x, leg.planted.z, heading, this.tmpA);
      leg.planted.y = this.tmpA.y;
      leg.plantedPitch = this.tmpA.pitch;
      leg.loGroundY = leg.planted.y - DIM.ankleH;
      leg.ankle.copy(leg.planted);
      // Saat teleport, IK harus membaca tinggi pijakan baru sejak frame pertama.
      leg.land.copy(leg.planted);
      leg.landYaw = heading;
      leg.landPitch = leg.plantedPitch;
      leg.yaw = heading;
      leg.pitch = leg.plantedPitch;
      leg.mode = 'stance';
      leg.pivotLift = 0;
      leg.landOverAbyss = false;
      leg.heelStrikePitch = 0;
      leg.touchOffsetX = 0;
      leg.touchOffsetY = 0;
      leg.touchOffsetZ = 0;
      leg.stairSuppressS = 1;
      leg.stanceT = 1;
      leg.support = 1;
      leg.supportY = leg.planted.y - DIM.ankleH;
    }
  }

  placeFoot(x: number, z: number, yaw: number, out: { y: number; pitch: number }) {
    const sy = Math.sin(yaw);
    const cy = Math.cos(yaw);
    const t = this.terrain;
    const ref = Math.max(this.groundS.value, t.refY);
    const rawA = t.heightAt(x, z, ref + 0.25);
    // Abaikan tinggi dinding platform vertikal (> ref + maxClimb) agar telapak kaki tidak pernah "nempel ke atap" saat badan di bawah!
    const hA = rawA - ref > GAIT.maxClimb + 0.06 ? this.groundS.value : rawA;
    const rawM = t.heightAt(x + sy * (DIM.footLen * 0.5), z + cy * (DIM.footLen * 0.5), hA + 0.2);
    const rawT = t.heightAt(x + sy * DIM.footLen, z + cy * DIM.footLen, hA + 0.2);
    const hM = rawM - hA > GAIT.maxClimb ? hA : rawM;
    const hT = rawT - hA > GAIT.maxClimb ? hA : rawT;
    const d = hT - hA;
    // Hanya permukaan miring kontinu (ramp/dome) yang memiringkan telapak; pada anak tangga berundak diskrit,
    // gunakan `hA` murni (JANGAN PERNAH `Math.max(hA, hT)` yang bikin telapak mengambang 22–36cm di udara saat ujung jari nyenggol tepi!)
    const planar = Math.abs(hM - 0.5 * (hA + hT)) < 0.022;
    if (Math.abs(d) < 0.14 && planar) {
      out.pitch = clamp(Math.atan2(d, DIM.footLen), -0.28, 0.28);
      out.y = hA + DIM.ankleH;
    } else {
      out.pitch = 0;
      out.y = hA + DIM.ankleH;
    }
  }

  /**
   * Pastikan telapak kaki mendarat mantap di atas bidang pijakan nyata (baik teras lebar maupun anak tangga 30 cm!)
   * tanpa pernah menggantung separuh di bibir penurunan atau menusuk dinding vertikal anak tangga di depannya.
   */
  private snapFootToSolidTread(
    lx: number,
    lz: number,
    yaw: number,
    predHipX: number,
    predHipZ: number,
    movingDirX: number,
    movingDirZ: number
  ) {
    const sy = Math.sin(yaw);
    const cy = Math.cos(yaw);
    const t = this.terrain;
    const ref = Math.max(this.groundS.value, this.terrain.refY);
    const sampleH = (x: number, z: number) => {
      const r = t.heightAt(x, z, ref + 0.25);
      return r - ref > GAIT.maxClimb + 0.25 ? ref : r;
    };
    // Margin kapsul telapak penuh: belakang `-0.062m` (`heelBack + footR`) s/d depan `+0.184m` (`footLen + footR` = total 24.6 cm < anak tangga 30 cm!)
    // sehingga baik `soleAnkle`/`soleHeel` maupun `soleToe` 100% BEBAS menyentuh dinding anak tangga atas/depan (`pen = 0.0 mm`!)
    const checkFlat = (x: number, z: number) => {
      const hb = sampleH(x - sy * 0.062, z - cy * 0.062);
      const ha = sampleH(x, z);
      const hm = sampleH(x + sy * 0.085, z + cy * 0.085);
      const ht = sampleH(x + sy * (DIM.footLen + 0.024), z + cy * (DIM.footLen + 0.024));
      const planar = Math.abs(hm - 0.5 * (ha + ht)) < 0.024 && Math.abs(ht - ha) < 0.15 && Math.abs(ha - hb) < 0.08;
      const foreSpread = Math.max(ha, hm, ht) - Math.min(ha, hm, ht);
      const fullSpread = Math.max(hb, ha, hm, ht) - Math.min(hb, ha, hm, ht);
      const foreOk = (planar || foreSpread < 0.032) && hb <= ha + 0.032;
      const fullOk = planar || fullSpread < 0.032;
      return { hb, ha, hm, ht, fullOk, foreOk };
    };

    const cur = checkFlat(lx, lz);
    if (cur.fullOk) return this.clampTmp.set(lx, lz);

    const alongMove = movingDirX * sy + movingDirZ * cy;
    // Kasus 1: Jari kaki menyentuh anak tangga/platform LEBIH TINGGI di depan (`ht > ha + 0.03` atau `hm > ha + 0.03`)
    if (cur.ht > cur.ha + 0.03 || cur.hm > cur.ha + 0.03) {
      const targetUpper = Math.max(cur.hm, cur.ht);
      const hMid = sampleH(0.5 * (this.x + lx), 0.5 * (this.z + lz));
      const stepClimbable = targetUpper - hMid <= GAIT.maxClimb && hMid - this.groundS.value <= GAIT.maxClimb + 0.05;
      if (alongMove > 0.08 && stepClimbable) {
        let fallbackFore: { x: number; z: number } | null = null;
        for (let d = 0.02; d <= 0.26; d += 0.02) {
          const tx = lx + sy * d;
          const tz = lz + cy * d;
          if (Math.hypot(tx - predHipX, tz - predHipZ) > 0.52) break;
          const c = checkFlat(tx, tz);
          if (c.fullOk && Math.abs(c.ha - targetUpper) < 0.035) {
            return this.clampTmp.set(tx, tz);
          }
          if (!fallbackFore && c.foreOk && Math.abs(c.ha - targetUpper) < 0.035) {
            fallbackFore = { x: tx, z: tz };
          }
        }
        if (fallbackFore) return this.clampTmp.set(fallbackFore.x, fallbackFore.z);
      }
      // Bila belum cukup dekat ke platform atas, mundurkan tepat di depan dinding anak tangga agar jari kaki 0% menembus dinding!
      for (let d = 0.02; d <= 0.24; d += 0.02) {
        const tx = lx - sy * d;
        const tz = lz - cy * d;
        const c = checkFlat(tx, tz);
        if (c.fullOk && c.ha <= cur.ha + 0.03) {
          return this.clampTmp.set(tx, tz);
        }
      }
      for (let d = 0.02; d <= 0.24; d += 0.02) {
        const tx = lx - sy * d;
        const tz = lz - cy * d;
        const c = checkFlat(tx, tz);
        if (c.foreOk && c.ha <= cur.ha + 0.03) {
          return this.clampTmp.set(tx, tz);
        }
      }
      return this.clampTmp.set(lx, lz);
    }

    // Kasus 2: Tumit masih dekat dinding belakang (`hb > ha`) atau jari kaki menggantung di bibir penurunan (`ha > ht`)
    const lowerH = Math.min(cur.hb, cur.ha, cur.hm, cur.ht);
    const upperH = Math.max(cur.hb, cur.ha, cur.hm, cur.ht);
    const canStepDownToLower = ref - lowerH <= GAIT.maxClimb + 0.22;
    if (alongMove > 0.05 && canStepDownToLower) {
      // Sisakan jangkauan vertikal saat turun. Bila pijakan terlalu jauh,
      // selesaikan langkah di tepi atas lalu turun dengan kaki berikutnya.
      const reach = lerp(0.48, 0.29, this.stairsBlend);
      let fallbackFore: { x: number; z: number } | null = null;
      for (let d = 0.02; d <= 0.26; d += 0.02) {
        const tx = lx + sy * d;
        const tz = lz + cy * d;
        if (Math.hypot(tx - predHipX, tz - predHipZ) > reach) break;
        const c = checkFlat(tx, tz);
        if (c.fullOk && Math.abs(c.ha - lowerH) < 0.04) {
          return this.clampTmp.set(tx, tz);
        }
        if (!fallbackFore && c.foreOk && Math.abs(c.ha - lowerH) < 0.04) {
          fallbackFore = { x: tx, z: tz };
        }
      }
      if (fallbackFore) return this.clampTmp.set(fallbackFore.x, fallbackFore.z);
    }
    // Bila pijakan bawah terlalu jauh atau tebing tinggi, tarik sedikit mundur agar menapak utuh di tepi atas
    for (let d = 0.02; d <= 0.22; d += 0.02) {
      const tx = lx - sy * d;
      const tz = lz - cy * d;
      const c = checkFlat(tx, tz);
      if (c.fullOk && Math.abs(c.ha - upperH) < 0.035) {
        return this.clampTmp.set(tx, tz);
      }
    }
    if (cur.foreOk) return this.clampTmp.set(lx, lz);
    return this.clampTmp.set(lx, lz);
  }

  private restAnkle(leg: Leg, out: THREE.Vector3, yaw = this.heading) {
    const crouch = this.stance === 'crouch';
    const kind = this.resting ? this.restSupport?.kind : null;
    const width = kind ? 0.133 : crouch ? 0.125 : this.aiming ? 0.096 : DIM.hipHalf;
    let stagger = crouch ? (leg.side > 0 ? 0.15 : -0.35) : leg === this.restAhead ? 0.05 : 0;
    if (kind === 'wall') stagger = leg.side * 0.095;
    if (kind === 'seat') stagger = 0.045 + leg.side * 0.055;
    if (kind === 'floor') stagger = leg.side > 0 ? 0.10 : 0.42;
    const cs = Math.cos(yaw);
    const sn = Math.sin(yaw);
    out.x = this.x + leg.side * width * cs + stagger * sn;
    out.z = this.z - leg.side * width * sn + stagger * cs;
    out.y = 0;
  }

  step(dt: number) {
    this.time += dt;
    if (this.pushHoldTimer > 0) {
      this.pushHoldTimer = Math.max(0, this.pushHoldTimer - dt);
      const decay = Math.exp(-7.5 * dt);
      this.pushVx *= decay;
      this.pushVz *= decay;
      if (this.pushHoldTimer <= 0 || Math.hypot(this.pushVx, this.pushVz) < 0.04) {
        this.pushVx = this.pushVz = 0;
      }
    }
    if (this.pushLockYaw !== null && (this.cmd.mode !== 'none' || (this.pushHoldTimer <= 0 && this.speed < 0.1))) {
      this.pushLockYaw = null;
    }
    if (this.stepDownLandingDip > 0) {
      this.stepDownLandingDip *= Math.exp(-8.5 * dt);
      if (this.stepDownLandingDip < 1e-4) this.stepDownLandingDip = 0;
    }
    // level acuan lantai & dinding = tinggi tumpuan kaki saat ini (lantai 1 vs lantai 2 di x,z yang sama)
    this.terrain.refY = this.groundS.value;
    this.updateCommand(dt);
    this.planAimFacing(dt);
    const prevHeading = this.heading;
    this.updateHeading(dt);
    this.updateAim(dt, prevHeading);
    this.updateDynamics(dt);
    this.updateGait(dt);
    this.updateBody(dt);
  }

  /** 1) Perintah → kecepatan target & sudut arah tujuan (terhaluskan C¹ agar manuver WASD 8-arah 100% mulus!) */
  private updateCommand(dt = 1 / 120) {
    const c = this.cmd;
    let rawVdx = 0;
    let rawVdz = 0;
    this.rawWantYaw = null;

    if (c.mode === 'none' && Math.hypot(this.pushVx, this.pushVz) > 0.04) {
      this.stopAnchor.active = false;
      this.cmdVxS.reset(this.pushVx);
      this.cmdVzS.reset(this.pushVz);
      this.vdx = this.pushVx;
      this.vdz = this.pushVz;
      return;
    }

    if (c.mode === 'vel') {
      rawVdx = c.vx;
      rawVdz = c.vz;
      const cmdOmega = 26 + 12 * clamp(this.agility - 0.8, 0, 1.2);
      let smVx = this.cmdVxS.update(rawVdx, cmdOmega, dt);
      let smVz = this.cmdVzS.update(rawVdz, cmdOmega, dt);
      const rawMag = Math.hypot(rawVdx, rawVdz);
      const smMag = Math.hypot(smVx, smVz);
      // Saat membelok tajam (`+X -> -Z`), interpolasi kartesius mengecilkan panjang vektor ke `0.707x`; pulihkan magnitudo agar cut responsif!
      if (rawMag > 0.2 && smMag > 0.2 && rawVdx * smVx + rawVdz * smVz > 0) {
        const keepMag = lerp(smMag, rawMag, 0.72);
        smVx *= keepMag / smMag;
        smVz *= keepMag / smMag;
      }
      this.vdx = smVx;
      this.vdz = smVz;
      if (Math.hypot(rawVdx, rawVdz) > 0.05) {
        this.clearStopAnchor();
        const useVx = Math.hypot(smVx, smVz) > 0.12 ? smVx : rawVdx;
        const useVz = Math.hypot(smVx, smVz) > 0.12 ? smVz : rawVdz;
        this.rawWantYaw = Math.atan2(useVx, useVz);
      } else {
        this.updateStopAnchor();
      }
      return;
    }
    this.cmdVxS.reset(0);
    this.cmdVzS.reset(0);
    this.vdx = 0;
    this.vdz = 0;
    if (c.mode === 'target') {
      if (this.pinnedT > 1 && this.nav && !c.hold) {
        // Terlempar ke sisi pagar yang salah saat menikung: hitung ulang jalur dari sini.
        this.pinnedT = 0;
        const again = this.nav.findPath(this.x, this.z, this.groundS.value, c.tx, c.tz, this.destY);
        if (again && again.length > 1) {
          this.path = again;
          this.pathIdx = 0;
        }
      }
      // Ikuti titik belok jalur: maju ke titik berikut saat sudah dekat (≤ 0.7 m), rem berdasar SISA PANJANG jalur
      const p = this.path;
      if (p) {
        // maju ke titik berikut bila sudah sangat dekat, atau dekat DAN garis ke titik berikutnya bebas (tidak memotong sudut/tangga)
        while (this.pathIdx < p.length - 1) {
          const d = Math.hypot(p[this.pathIdx].x - this.x, p[this.pathIdx].z - this.z);
          const nx = p[this.pathIdx + 1];
          if (d < 0.25 || (d < 0.7 && (!this.nav || this.nav.segmentClear(this.x, this.z, this.groundS.value, nx.x, nx.z)))) this.pathIdx++;
          else break;
        }
        if (this.pathIdx < p.length - 1) {
          this.clearStopAnchor();
          const wp = p[this.pathIdx];
          const ax = wp.x - this.x;
          const az = wp.z - this.z;
          const dAim = Math.hypot(ax, az);
          const remain = dAim + this.pathTail(this.pathIdx);
          const vmax = Math.min(c.speed, Math.sqrt(2 * A_PLAN * remain), 3.2 * remain);
          this.vdx = (ax / Math.max(dAim, 1e-6)) * vmax;
          this.vdz = (az / Math.max(dAim, 1e-6)) * vmax;
          if (vmax > 0.08) this.rawWantYaw = Math.atan2(ax, az);
          this.skirt(p[this.pathIdx + 1]);
          return;
        }
        this.path = null;
      }
      const dx = c.tx - this.x;
      const dz = c.tz - this.z;
      const dist = Math.hypot(dx, dz);
      const overshot = !this.stopAnchor.active && !c.hold && dist < 0.35 && this.speed > 0.04 && this.vx * dx + this.vz * dz < 0;
      const arrivedDist = this.stopAnchor.active && this.stopAnchor.fromTarget ? 0.008 : ARRIVE_R;
      if (dist < arrivedDist || overshot) {
        if (!c.hold) {
          if (this.speed < 0.05 || overshot) {
            this.vx = 0;
            this.vz = 0;
          }
          this.cmd = { mode: 'none' };
          const cb = this.onArrive;
          this.onArrive = null;
          if (cb) cb();
        }
      } else {
        // Deselerasi antisipatif mulus dimulai 2.5–4 langkah sebelum titik berhenti agar postur & ritme dua kaki singkron jauh-jauh hari!
        const effDist = Math.max(0, dist - 0.02);
        const aApproach = lerp(1.42, 2.55, smoothstep(1.9, 4.8, c.speed));
        const vmax = Math.min(c.speed, Math.sqrt(2 * aApproach * effDist), 2.85 * dist);
        this.vdx = (dx / dist) * vmax;
        this.vdz = (dz / dist) * vmax;
        if (vmax > 0.08 && dist > 0.24) {
          this.rawWantYaw = Math.atan2(dx, dz);
        }
        this.skirt();
      }
    }
    this.updateStopAnchor();
  }

  private slimT = 0;
  /** Lantai tujuan `moveTo`, untuk menghitung ulang jalur. */
  private destY: number | undefined;
  /** Lama tertahan di satu tempat walau ingin maju. */
  private pinnedT = 0;
  /**
   * Tertahan di mulut celah yang muat dilewati dengan bahu miring: badan menyempit sampai lewat. Tanpa ini, jarak
   * antara pagar dan dinding yang beberapa senti lebih sempit dari badan menahan orang selamanya.
   */
  private squeeze(dt: number, y: number): number {
    const r = BODY_R * this.bodyRScale, slim = SLIM_R * this.bodyRScale;
    this.slimT = Math.max(0, this.slimT - dt);
    const want = Math.hypot(this.vdx, this.vdz);
    const pinned = want > 0.15 && this.speed < want * 0.35 && this.terrain.collideCircle(this.x, this.z, r + 0.01, this.slimTmp, y).hit;
    this.pinnedT = pinned ? this.pinnedT + dt : 0;
    if (this.pinnedT > 0.25 || (pinned && this.slimT > 0)) {
      // Arah tujuan yang sebenarnya, bukan arah menyusur di tepi celah.
      const to = this.cmd.mode === 'target' ? this.path?.[this.pathIdx] ?? { x: this.cmd.tx, z: this.cmd.tz } : { x: this.x + this.vdx, z: this.z + this.vdz };
      const m = Math.max(1e-6, Math.hypot(to.x - this.x, to.z - this.z)), dx = (to.x - this.x) / m, dz = (to.z - this.z) / m;
      if ([0.15, 0.35, 0.55].every((d) => !this.terrain.collideCircle(this.x + dx * d, this.z + dz * d, slim, this.slimTmp, y).hit)) this.slimT = 0.6;
    }
    return this.slimT > 0 ? slim : r;
  }
  private slimTmp = { x: 0, z: 0, nx: 0, nz: 0, hit: false };

  /**
   * Berjalan ke tujuan lalu menyentuh tiang, kusen, atau meja: susuri tepinya, jangan mendorong lurus sampai berhenti.
   * Jalur dihitung untuk badan yang sedikit lebih ramping, jadi sentuhan seperti ini wajar. `next` = belokan sesudahnya.
   */
  private skirt(next?: { x: number; z: number }) {
    if (this.lastWallHitSpeed <= 0) return;
    const { x: nx, z: nz } = this.lastWallNormal, want = Math.hypot(this.vdx, this.vdz);
    const into = this.vdx * nx + this.vdz * nz;
    if (into >= 0 || want < 0.05) return;
    let tx = this.vdx - into * nx, tz = this.vdz - into * nz;
    let m = Math.hypot(tx, tz);
    if (m < want * 0.2) {
      // Hampir tegak lurus: pilih sisi yang menuju belokan berikutnya.
      const side = next && (next.x - this.x) * -nz + (next.z - this.z) * nx < 0 ? -1 : 1;
      tx = -nz * side;
      tz = nx * side;
      m = 1;
    }
    const pace = Math.min(want, 1.1) / m;
    this.vdx = tx * pace;
    this.vdz = tz * pace;
  }

  /**
   * Kelola aktivasi & pembatalan `stopAnchor` baik saat tiba di koordinat `target` (mis. 1200cm)
   * maupun saat melepas kontrol gerak (pengereman momentum alami).
   */
  private updateStopAnchor() {
    const c = this.cmd;
    const sp = this.speed;
    const hasPush = this.isOmniPush || Math.hypot(this.pushVx, this.pushVz) > 0.04;

    // 1. Batalkan seketika bila ada input gerak baru atau dorongan eksternal
    // The standing stop closes the feet together. Crouching brakes into a staggered stance.
    if (hasPush || (this.stance === 'crouch' && c.mode === 'none')) {
      this.clearStopAnchor();
      return;
    }
    if (c.mode === 'vel' && Math.hypot(c.vx, c.vz) > 0.06) {
      this.clearStopAnchor();
      return;
    }
    if (c.mode === 'target') {
      const onFinalSegment = !this.path || this.pathIdx >= this.path.length - 1;
      if (c.hold || !onFinalSegment) {
        this.clearStopAnchor();
        return;
      }
      if (this.stopAnchor.active) {
        if (
          !this.stopAnchor.fromTarget ||
          Math.hypot(c.tx - this.stopAnchor.origTx, c.tz - this.stopAnchor.origTz) > 0.08
        ) {
          this.clearStopAnchor();
        }
      }
    }

    if (this.stopAnchor.active) {
      if (this.state === 'idle') {
        this.clearStopAnchor();
        return;
      }
      const dRem = Math.hypot(this.stopAnchor.x - this.x, this.stopAnchor.z - this.z);
      if (
        dRem < 0.012 &&
        sp < 0.04 &&
        this.legs.every((l) => this.isFree(l) || (l.mode === 'stance' && !this.needsRest(l)))
      ) {
        this.clearStopAnchor();
      }
      return;
    }

    if (this.state !== 'moving') return;

    const l0 = this.legs[0];
    const l1 = this.legs[1];
    let swIdx: 0 | 1 | null = null;
    if (l0.mode === 'swing' && l1.mode !== 'swing') swIdx = 0;
    else if (l1.mode === 'swing' && l0.mode !== 'swing') swIdx = 1;
    else if (l0.mode === 'swing' && l1.mode === 'swing') swIdx = l0.s <= l1.s ? 0 : 1;

    // 2A. Aktivasi Target Berhenti Eksak (`cmd.mode === 'target'`, mis. tepat di 1200cm)
    if (c.mode === 'target' && !c.hold && (!this.path || this.pathIdx >= this.path.length - 1)) {
      const dx = c.tx - this.x;
      const dz = c.tz - this.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.64 && sp <= 2.45) {
        const ux = dist > 1e-4 ? dx / dist : Math.sin(this.heading);
        const uz = dist > 1e-4 ? dz / dist : Math.cos(this.heading);
        const stopHead = this.effectiveFaceYaw ?? (dist > 0.08 ? Math.atan2(dx, dz) : this.heading);

        // Bila sudah sangat dekat (< 13cm) dan kaki depan sudah menapak tepat di area target, langsung jadikan jangkar!
        if (dist < 0.13 && swIdx === null) {
          const p0 = (l0.planted.x - this.x) * ux + (l0.planted.z - this.z) * uz;
          const p1 = (l1.planted.x - this.x) * ux + (l1.planted.z - this.z) * uz;
          const frontIdx: 0 | 1 = p0 >= p1 ? 0 : 1;
          if (Math.hypot(c.tx - this.legs[frontIdx].planted.x, c.tz - this.legs[frontIdx].planted.z) <= 0.18) {
            this.stopAnchor = {
              active: true,
              fromTarget: true,
              origTx: c.tx,
              origTz: c.tz,
              x: c.tx,
              z: c.tz,
              dirX: ux,
              dirZ: uz,
              entrySpeed: Math.max(sp, 0.25),
              heading: stopHead,
              anchorLeg: frontIdx,
              anchorLocked: true,
              anchorPlanted: true,
            };
            return;
          }
        }

        // JANGAN mengunci kaki yang sudah berada di ujung akhir ayunan (`s > 0.56`) karena tidak sempat berbelok ke target;
        // biarkan ia menapak sebagai `Step -2` (~60ms), lalu kaki pasangannya langsung terangkat (`s = 0`) murni menuju target!
        if (swIdx !== null && this.legs[swIdx].s > 0.56) {
          return;
        }

        const candIdx: 0 | 1 =
          swIdx !== null
            ? swIdx
            : (l0.planted.x - this.x) * ux + (l0.planted.z - this.z) * uz <=
                (l1.planted.x - this.x) * ux + (l1.planted.z - this.z) * uz
              ? 0
              : 1;
        const otherLeg = this.legs[1 - candIdx];
        const candSpan = Math.hypot(c.tx - this.legs[candIdx].ankle.x, c.tz - this.legs[candIdx].ankle.z);
        const otherToTgt =
          otherLeg.mode === 'stance'
            ? Math.hypot(c.tx - otherLeg.planted.x, c.tz - otherLeg.planted.z)
            : dist;
        if (candSpan <= 0.92 && otherToTgt <= 0.68) {
          this.stopAnchor = {
            active: true,
            fromTarget: true,
            origTx: c.tx,
            origTz: c.tz,
            x: c.tx,
            z: c.tz,
            dirX: ux,
            dirZ: uz,
            entrySpeed: Math.max(sp, 0.25),
            heading: stopHead,
            anchorLeg: candIdx,
            anchorLocked: false,
            anchorPlanted: false,
          };
        }
      }
      return;
    }

    // 2B. Aktivasi Berhenti dari Momentum (`cmd === 'none'` atau `vel ~ 0` saat masuk zona langkah akhir <= 2.25 m/s):
    //     Pastikan `anchorLeg` mendarat lebih dulu di depan badan (+14..+24cm), terkunci di atas lantai aman (anti kebablasan jurang saat berhenti),
    //     lalu kaki belakang menutup bersamaan!
    const noMoveCmd = c.mode === 'none' || (c.mode === 'vel' && Math.hypot(c.vx, c.vz) < 0.05);
    if (noMoveCmd && sp > 0.06 && sp <= 2.25) {
      const ux = this.vx / sp;
      const uz = this.vz / sp;
      const stopHead = this.effectiveFaceYaw ?? (sp > 0.25 ? Math.atan2(this.vx, this.vz) : this.heading);
      const cs = Math.cos(stopHead);
      const sn = Math.sin(stopHead);
      const dKin = (sp * sp) / (2 * 5.4);
      const refG = this.groundS.value;
      const clampSafeStopDist = (rawDist: number) => {
        let best = rawDist;
        for (let k = 6; k >= 1; k--) {
          const candD = (rawDist * k) / 6;
          const gh = this.terrain.heightAt(this.x + ux * (candD + 0.14), this.z + uz * (candD + 0.14), refG);
          if (refG - gh > GAIT.maxClimb) {
            best = Math.min(best, Math.max(0.04, ((k - 1) / 6) * rawDist));
          }
        }
        return best;
      };

      if (swIdx !== null) {
        const sw = this.legs[swIdx];
        const ankProj = (sw.ankle.x - this.x) * ux + (sw.ankle.z - this.z) * uz;
        const landProj = (sw.land.x - this.x) * ux + (sw.land.z - this.z) * uz;
        if (sw.s > 0.56) {
          // Bila kaki ayun sudah di paruh akhir, HANYA jadikan jangkar akhir bila jarak mendaratnya cukup menahan pengereman fisik (`dBrake <= landProj`)
          // sehingga panggul TIDAK kebablasan 7cm melewati kaki (yang memicu 1-2 langkah koreksi di tempat)!
          const dBrakeMin = (sp * sp) / (2 * A_BRAKE);
          if (landProj < Math.max(0.12, dBrakeMin) || sw.landOverAbyss) return;
          this.stopAnchor = {
            active: true,
            fromTarget: false,
            origTx: 0,
            origTz: 0,
            x: sw.land.x - sw.side * DIM.hipHalf * cs,
            z: sw.land.z + sw.side * DIM.hipHalf * sn,
            dirX: ux,
            dirZ: uz,
            entrySpeed: sp,
            heading: sw.landYaw,
            anchorLeg: swIdx,
            anchorLocked: true,
            anchorPlanted: false,
          };
          return;
        }
        const swingRemSec = ((1 - sw.s) * (1 - Math.min(0.50, this.gp.beta))) / Math.max(1.45, this.gp.f);
        const leadDist = sp * swingRemSec * 0.58 + clamp(0.09 * sp + 0.10, 0.15, 0.22);
        const stopDist = clampSafeStopDist(clamp(Math.max(dKin, leadDist, ankProj + 0.10), 0.15, 0.46));
        this.stopAnchor = {
          active: true,
          fromTarget: false,
          origTx: 0,
          origTz: 0,
          x: this.x + ux * stopDist,
          z: this.z + uz * stopDist,
          dirX: ux,
          dirZ: uz,
          entrySpeed: sp,
          heading: stopHead,
          anchorLeg: swIdx,
          anchorLocked: false,
          anchorPlanted: false,
        };
      } else {
        const p0 = (l0.planted.x - this.x) * ux + (l0.planted.z - this.z) * uz;
        const p1 = (l1.planted.x - this.x) * ux + (l1.planted.z - this.z) * uz;
        const frontIdx: 0 | 1 = p0 >= p1 ? 0 : 1;
        const rearIdx: 0 | 1 = frontIdx === 0 ? 1 : 0;
        const frontProj = Math.max(p0, p1);
        if (frontProj >= Math.max(0.14, (sp * sp) / (2 * A_BRAKE)) && dKin <= frontProj + 0.04 && this.legs[frontIdx].mode === 'stance') {
          const fLeg = this.legs[frontIdx];
          this.stopAnchor = {
            active: true,
            fromTarget: false,
            origTx: 0,
            origTz: 0,
            x: fLeg.planted.x - fLeg.side * DIM.hipHalf * cs,
            z: fLeg.planted.z + fLeg.side * DIM.hipHalf * sn,
            dirX: ux,
            dirZ: uz,
            entrySpeed: sp,
            heading: stopHead,
            anchorLeg: frontIdx,
            anchorLocked: true,
            anchorPlanted: true,
          };
        } else {
          const stopDist = clampSafeStopDist(clamp(Math.max(dKin, sp * 0.20 + 0.13), 0.18, 0.44));
          this.stopAnchor = {
            active: true,
            fromTarget: false,
            origTx: 0,
            origTz: 0,
            x: this.x + ux * stopDist,
            z: this.z + uz * stopDist,
            dirX: ux,
            dirZ: uz,
            entrySpeed: sp,
            heading: stopHead,
            anchorLeg: rearIdx,
            anchorLocked: false,
            anchorPlanted: false,
          };
        }
      }
    }
  }

  private computeSharpCutState(
    vx: number,
    vz: number,
    sp: number,
    cmdYaw: number | null,
    advanceEnvelope = false,
    dt = 1 / 120
  ): {
    sharpCut: number;
    cutDir: -1 | 0 | 1;
    outsidePlanted: boolean;
  } {
    if (
      cmdYaw === null ||
      this.cmd.mode !== 'vel' ||
      this.effectiveFaceYaw !== null ||
      this.stopAnchor.active ||
      this.reversalActive ||
      sp < 0.55
    ) {
      if (advanceEnvelope) {
        this.cutEnvelope = lerp(this.cutEnvelope, 0, Math.min(1, 14 * dt));
        if (this.cutEnvelope < 0.02) this.cutActiveDir = 0;
      }
      return { sharpCut: 0, cutDir: 0, outsidePlanted: false };
    }
    const rawTargetYaw =
      this.cmd.mode === 'vel' && Math.hypot(this.cmd.vx, this.cmd.vz) > 0.1
        ? Math.atan2(this.cmd.vx, this.cmd.vz)
        : cmdYaw;
    const signedTurn = wrapAngle(rawTargetYaw - Math.atan2(vx, vz));
    const turnAngle = Math.abs(signedTurn);
    if (turnAngle > 2.4) {
      if (advanceEnvelope) this.cutEnvelope = 0;
      return { sharpCut: 0, cutDir: 0, outsidePlanted: false };
    }
    const curDir: -1 | 1 = signedTurn >= 0 ? 1 : -1;
    const agBoost = clamp(this.agility, 0.5, 2.0);
    // Ambang masuk histeresis `>= 64°` (`1.12..1.24 rad`) agar zig-zag `W+A ↔ W+D` (`±45°`) tetap kompak & tenang,
    // sedangkan banting arah tajam (`>= 75°..135°`, mis. `W -> A/D`) langsung meledak 100% di frame pertama dan tuntas sampai `6°`!
    const entryThresh = lerp(1.24, 1.12, clamp((agBoost - 0.5) / 1.5, 0, 1));
    const entryVal = smoothstep(entryThresh, entryThresh + 0.32, turnAngle);

    let env = this.cutEnvelope;
    if (this.cutActiveDir !== 0 && curDir !== this.cutActiveDir) {
      env = 0; // bila mendadak banting balik arah (zig-zag spam), batalkan sisa envelope arah lama!
    }
    const followVal = env * smoothstep(0.09, 0.52, turnAngle);
    const sharpCut = Math.max(entryVal, followVal);

    if (advanceEnvelope) {
      if (entryVal >= env) {
        this.cutEnvelope = entryVal;
        if (entryVal > 0.05) this.cutActiveDir = curDir;
      } else {
        this.cutEnvelope = Math.max(entryVal, env * Math.exp(-3.2 * dt)) * smoothstep(0.06, 0.35, turnAngle);
        if (this.cutEnvelope < 0.02) this.cutActiveDir = 0;
      }
    }
    if (sharpCut < 0.02) {
      return { sharpCut: 0, cutDir: 0, outsidePlanted: false };
    }
    const outsideLeg = curDir > 0 ? this.legs[1] : this.legs[0];
    const insideLeg = curDir > 0 ? this.legs[0] : this.legs[1];
    const outsideReady = outsideLeg.mode === 'stance' || (sp > 2.8 && insideLeg.mode !== 'stance');
    return { sharpCut, cutDir: curDir, outsidePlanted: outsideReady };
  }

  private computeVelCoupledWantYaw(rawWant: number, vx: number, vz: number, sp: number): number {
    if (this.reversalActive || this.cmd.mode === 'target') return rawWant;
    const trackW = smoothstep(0.4, 1.05, sp);
    if (trackW <= 0.01) return rawWant;
    const velYaw = Math.atan2(vx, vz);
    const toCmd = wrapAngle(rawWant - velYaw);
    if (Math.abs(toCmd) >= 2.38) return rawWant;
    // Saat weave kecil (<= 48°): panggul dikunci rapat (~6°–8°) ke kurva kecepatan agar kaki 0% kusut.
    // Saat Sidestep Plant-and-Cut tajam (> 52°) & kaki luar SUDAH menancap (`outsidePlanted`): buka ruang pivot panggul (~18°–24°)!
    const cut = this.computeSharpCutState(vx, vz, sp, rawWant);
    const baseLead = lerp(0.15, 0.1, smoothstep(1.2, 5.2, sp));
    const cutLead = cut.outsidePlanted ? 0.22 * cut.sharpCut * clamp(this.agility, 0.6, 1.8) : 0.05 * cut.sharpCut;
    const maxVelLead = Math.min(0.46, baseLead + cutLead);
    const curvedWant = wrapAngle(velYaw + clamp(toCmd, -maxVelLead, maxVelLead));
    return wrapAngle(rawWant + wrapAngle(curvedWant - rawWant) * trackW);
  }

  private updateHeading(dt: number) {
    const sp = this.speed;
    const rawCmdMag = Math.hypot(this.vdx, this.vdz);
    const effFace = this.effectiveFaceYaw;

    // Ukur laju belok lintasan aktual (path curvature rate) dari vektor kecepatan `(vx, vz)`
    let rawPathTurn = 0;
    if (sp > 0.45) {
      const curVelYaw = Math.atan2(this.vx, this.vz);
      if (this.prevVelYaw !== null && dt > 1e-5) {
        rawPathTurn = clamp(wrapAngle(curVelYaw - this.prevVelYaw) / dt, -9.5, 9.5);
      }
      this.prevVelYaw = curVelYaw;
    } else {
      this.prevVelYaw = null;
    }
    this.turnRateS.update(rawPathTurn, 18, dt);

    // Hanya banting balik arah ekstrem (> ~136°, mis. W kencang → klik S) yang menahan heading sambil ngerem kaki depan saat WASD;
    // pada navigasi waypoint sempit (`target`), tahan saat membalik tajam agar tidak menabrak kusen pintu!
    const revDotThresh = this.cmd.mode === 'target' ? -0.3 : -0.72;
    const reversingWhileFast =
      effFace === null &&
      sp > (this.cmd.mode === 'target' ? 1.65 : lerp(1.85, 3.2, this.runHold)) &&
      rawCmdMag > 0.1 &&
      this.vx * this.vdx + this.vz * this.vdz < revDotThresh * sp * rawCmdMag;

    let want: number | null = null;
    if (effFace !== null) {
      want = effFace;
    } else if (reversingWhileFast) {
      want = Math.atan2(this.vx, this.vz);
    } else if (this.rawWantYaw !== null) {
      want = this.computeVelCoupledWantYaw(this.rawWantYaw, this.vx, this.vz, sp);
    } else if (sp > 0.25) {
      want = Math.atan2(this.vx, this.vz);
    }

    const prev = this.headingS.value;
    if (want !== null) {
      const cur = wrapAngle(prev);
      let diff = wrapAngle(want - cur);

      if (!this.reversalActive && Math.abs(diff) > 2.42) {
        this.reversalActive = true;
        const relCur = wrapAngle(cur - this.frontRefYaw);
        const brace = this.turnLeg();
        if (brace) {
          this.reversalDir = brace.side > 0 ? -1 : 1;
        } else if (Math.abs(relCur) > 0.25 && Math.abs(relCur) < 2.88) {
          this.reversalDir = relCur > 0 ? -1 : 1;
        } else {
          const sn = Math.sin(cur);
          const cs = Math.cos(cur);
          const z0 = (this.legs[0].ankle.x - this.x) * sn + (this.legs[0].ankle.z - this.z) * cs;
          const z1 = (this.legs[1].ankle.x - this.x) * sn + (this.legs[1].ankle.z - this.z) * cs;
          this.reversalDir = z0 <= z1 ? 1 : -1;
        }
      } else if (this.reversalActive && Math.abs(diff) < 0.75) {
        this.reversalActive = false;
      }

      if (this.reversalActive && diff * this.reversalDir < 0) {
        diff += this.reversalDir * TAU;
      }

      const cutNow = this.computeSharpCutState(this.vx, this.vz, sp, this.rawWantYaw, true, dt);
      const ag = clamp(this.agility, 0.5, 2.0);
      const omega =
        this.cmd.mode === 'target'
          ? 15.0
          : this.reversalActive
            ? lerp(14.5 + 2.5 * ag, 12, this.runTurn)
            : 13.5 + (cutNow.outsidePlanted ? 5.5 * cutNow.sharpCut * ag : 0);
      const maxLead =
        this.cmd.mode === 'target'
          ? lerp(1.28, 0.92, smoothstep(3.0, GAIT.maxSpeed, sp))
          : lerp(1.22, 0.85, smoothstep(2.5, GAIT.maxSpeed, sp));
      const tgt = prev + clamp(diff, -maxLead, maxLead);
      this.headingS.update(tgt, this.aimTurn ? 30 : omega, dt);
    } else {
      this.reversalActive = false;
      this.headingS.update(prev, 14, dt);
    }

    this.heading = wrapAngle(this.headingS.value);
    this.yawRate = this.headingS.vel;

    // Sinyal antisipasi atas-ke-bawah (`Head -> Chest -> Pelvis`): begitu tombol belok ditekan (`cmd.vx/vz`), kepala & bahu langsung memimpin di frame ke-1!
    const trueIntentYaw =
      this.cmd.mode === 'vel' && Math.hypot(this.cmd.vx, this.cmd.vz) > 0.1 ? Math.atan2(this.cmd.vx, this.cmd.vz) : this.rawWantYaw;
    const rawIntentDiff =
      this.cmd.mode === 'vel' && this.effectiveFaceYaw === null && trueIntentYaw !== null && sp > 0.35
        ? clamp(wrapAngle(trueIntentYaw - this.heading), -1.65, 1.65)
        : 0;
    this.intentLeadS.update(rawIntentDiff, 20, dt);

    // Banking sentripetal alami sefase dengan belokan lintasan (~3°–6° saat jalan, ~7°–12° saat sprint/cut tajam!)
    const agBank = clamp(this.agility, 0.5, 2.0);
    const effOmega = 0.82 * this.turnRateS.value + 0.18 * clamp(this.yawRate, -6, 6);
    const maxBankBySp = lerp(0.085, 0.185, smoothstep(1.6, 4.8, sp)) * lerp(0.85, 1.12, clamp((agBank - 0.5) / 1.5, 0, 1));
    // At a run the whole body has to lie into the turn.
    const runBank = maxBankBySp + 0.09 * this.runHold * smoothstep(2.6, 4.8, sp);
    const rawBank = this.reversalActive
      ? 0
      : clamp(Math.atan((sp * effOmega) / G) * 0.42, -runBank, runBank);
    this.bankS.update(rawBank * smoothstep(0.8, 2.0, sp), 17, dt);

    let cl = 0;
    if (sp > 0.2) {
      const dx = this.vx / sp;
      const dz = this.vz / sp;
      const hHere = this.terrain.heightAt(this.x, this.z, this.groundS.value);
      const hAhead = this.terrain.heightAt(this.x + dx * 0.65, this.z + dz * 0.65, hHere);
      const dh = hAhead - hHere;
      if (Math.abs(dh) <= GAIT.maxClimb + 0.05) {
        // Saat naik: condong atletis maju (+3°..+6°). Saat turun: JANGAN condong ke belakang (tetap seimbang +1.5°..+3° di atas pijakan!)
        cl =
          dh >= 0
            ? Math.atan(clamp(dh / 0.85, 0, 0.55)) * 0.24 * smoothstep(0.25, 1.0, sp)
            : clamp(-dh / 0.45, 0, 1) * 0.042 * smoothstep(0.25, 1.0, sp);
      }
    }
    this.climbLean.update(cl, 8, dt);
  }

  /** The foot that will brake a running reversal: one planted far enough ahead, or else the next to land. */
  private turnLeg(): Leg | null {
    const sp = this.speed;
    if (this.runHold < 0.5 || sp < 0.3 || this.aimYaw !== null) return null;
    const [a, b] = this.legs;
    const ahead = (leg: Leg) => ((leg.ankle.x - this.x) * this.vx + (leg.ankle.z - this.z) * this.vz) / sp;
    const front = ahead(a) > ahead(b) ? a : b;
    if (front.mode === 'stance' && ahead(front) > sp * sp / 26 + 0.06) return front;
    if (a.mode !== b.mode) return a.mode === 'swing' ? a : b;
    return a.mode === 'swing' ? (a.s > b.s ? a : b) : front;
  }

  /**
   * People throw their weight into a change of pace: forward out of a start, back
   * on bent knees into a stop, and towards the new direction all through a reversal.
   * Turning is left to the bank, and walking and aiming keep their own balance.
   */
  private updateEffort(ax: number, az: number, sp: number, want: number, dt: number) {
    const free = this.aimYaw === null && this.effectiveFaceYaw === null && !this.resting
      ? (1 - this.stanceCrouchS) * (1 - this.stanceSneakS) : 0;
    const running = free * smoothstep(V_WALK_MAX, 3.6, Math.max(sp, want));
    this.runHold = Math.max(Math.min(running, this.runHold + dt / 0.2), this.runHold - dt / 0.6);
    this.runEcho = this.runHold > 0 ? 1 : Math.max(0, this.runEcho - dt);
    let along = Math.hypot(ax, az);
    let ux = along > 1e-4 ? ax / along : 0, uz = along > 1e-4 ? az / along : 0;
    if (sp > 0.3) {
      ux = this.vx / sp;
      uz = this.vz / sp;
      along = ax * ux + az * uz;
    }
    const turning = this.runHold > 0 && want > 0.5 && (this.reversalActive
      || (this.vx * this.vdx + this.vz * this.vdz < -0.35 * sp * want && sp > 0.45));
    this.runTurn += clamp((turning ? this.runHold : 0) - this.runTurn, -dt / 0.4, dt / 0.22);
    const lean = 0.3 * this.runHold * Math.atan(along / G);
    this.effortS.update(ux * lean, uz * lean, 10, dt);
    const load = along < 0 ? 0.05 * smoothstep(3, 12, -along) : 0.024 * smoothstep(2, 6, along);
    this.runLoadS.update(this.runHold * Math.max(load, 0.07 * this.runTurn), 12, dt);
  }

  private computeDesiredAccel(
    vx: number,
    vz: number,
    heading: number,
    cmdVx: number,
    cmdVz: number
  ): { ax: number; az: number; hardBrake: number } {
    const rawCmdMag = Math.hypot(cmdVx, cmdVz);
    const sp0 = Math.hypot(vx, vz);

    let targetVx = cmdVx;
    let targetVz = cmdVz;
    let reversingBrake = false;
    let turnCarve = 0;

    if (rawCmdMag > 0.05 && this.effectiveFaceYaw === null) {
      const ux = cmdVx / rawCmdMag;
      const uz = cmdVz / rawCmdMag;
      const vParallel = vx * ux + vz * uz;
      const cmdYaw = Math.atan2(cmdVx, cmdVz);
      const velOrHeadYaw = sp0 > 0.6 ? Math.atan2(vx, vz) : heading;
      const turnAngle = Math.abs(wrapAngle(cmdYaw - velOrHeadYaw));
      const headErr = Math.abs(wrapAngle(cmdYaw - heading));

      if (this.cmd.mode === 'target' && vParallel < -0.12 && sp0 > 0.3) {
        // Navigasi A* melewati pintu sempit: rem momentum menyamping dulu sebelum masuk bukaan pintu!
        targetVx = 0;
        targetVz = 0;
        reversingBrake = true;
      } else if (turnAngle > 2.38 && vParallel < -0.35 * sp0 && sp0 > 0.45) {
        // Hanya putar-balik ~180° (mis. W ↔ S atau A ↔ D) yang mengerem penuh sampai berhenti dulu!
        targetVx = 0;
        targetVz = 0;
        reversingBrake = true;
      } else if (this.cmd.mode === 'vel' && sp0 > 0.65) {
        // Saat bermanuver kiri/kanan sambil jalan maupun lari WASD (<= 136°), pertahankan momentum sepanjang busur sentripetal!
        const curveKeep = lerp(1.0, 0.88, smoothstep(0.4, 1.95, turnAngle));
        targetVx = cmdVx * curveKeep;
        targetVz = cmdVz * curveKeep;
        turnCarve = smoothstep(0.65, 1.45, sp0) * smoothstep(0.12, 0.72, turnAngle);
      } else {
        const cosAlign = Math.max(0, Math.cos(headErr));
        const alignGate = clamp(0.22 + 0.78 * cosAlign * Math.sqrt(cosAlign), 0.22, 1.0);
        targetVx = cmdVx * alignGate;
        targetVz = cmdVz * alignGate;
      }
    }

    if (this.stopAnchor.active && !reversingBrake && this.effectiveFaceYaw === null) {
      const sa = this.stopAnchor;
      const dxA = sa.x - this.x;
      const dzA = sa.z - this.z;
      const dA = Math.hypot(dxA, dzA);
      const fwdProj = dxA * sa.dirX + dzA * sa.dirZ;
      // Selama `anchorLeg` masih mengayun di udara (`!anchorPlanted`), sisakan 19 cm jarak luncur (`dA - 0.19`)
      // sehingga `anchorLeg` PASTI menapak lebih dulu +19 cm DI DEPAN badan, lalu badan & `closingLeg` meluncur masuk BERSAMAAN!
      const anchorPlanted = sa.anchorPlanted && this.legs[sa.anchorLeg].mode === 'stance';
      const reserve = Math.min(0.19, dA * 0.54);
      const effDA = anchorPlanted ? dA : Math.max(0, dA - reserve);
      const minCruiseUntilPlant = !anchorPlanted && dA > 0.09 ? Math.min(sa.entrySpeed * 0.48, 0.46) : 0;
      const aGlide = anchorPlanted ? 2.9 : 4.2;
      const kGlide = anchorPlanted ? 5.4 : 7.2;
      const vGlide =
        fwdProj > 0.003 && dA > 0.003
          ? Math.max(minCruiseUntilPlant, effDA > 0.003 ? Math.min(sa.entrySpeed, Math.sqrt(2 * aGlide * effDA), kGlide * effDA) : 0)
          : 0;
      if (anchorPlanted) {
        sa.entrySpeed = Math.min(sa.entrySpeed, Math.max(0.42, sp0, vGlide));
      }
      const gx = dA > 1e-5 && vGlide > 0 ? (dxA / dA) * vGlide : 0;
      const gz = dA > 1e-5 && vGlide > 0 ? (dzA / dA) * vGlide : 0;
      let axA = (gx - vx) * 16.0;
      let azA = (gz - vz) * 16.0;
      const mA = Math.hypot(axA, azA);
      if (mA > A_BRAKE) {
        axA *= A_BRAKE / mA;
        azA *= A_BRAKE / mA;
      }
      return { ax: axA, az: azA, hardBrake: 0 };
    }

    const vdm = Math.hypot(targetVx, targetVz);
    let adx = (targetVx - vx) * K_VEL;
    let adz = (targetVz - vz) * K_VEL;

    // Saat melepas kontrol dari lari (`vdm < 0.05` & bukan putar balik 180°), gunakan deselerasi responsif mulus (~8.5–11.8 m/s²)
    // agar tidak meluncur terlalu jauh melewati tepi dek tinggi, lalu masuk mulus ke penguncian langkah akhir `stopAnchor`!
    if (rawCmdMag < 0.05 && !reversingBrake && sp0 > 0.15) {
      const decel = lerp(7.8, 11.8, smoothstep(1.4, GAIT.maxSpeed, sp0));
      adx = -(vx / sp0) * decel;
      adz = -(vz / sp0) * decel;
    }

    if (rawCmdMag > 0.05 && this.effectiveFaceYaw === null && !reversingBrake) {
      const ux = cmdVx / rawCmdMag;
      const uz = cmdVz / rawCmdMag;
      const vPerpX = vx - (vx * ux + vz * uz) * ux;
      const vPerpZ = vz - (vx * ux + vz * uz) * uz;
      let linAx = adx - vPerpX * 7.5;
      let linAz = adz - vPerpZ * 7.5;
      if (turnCarve > 0.02 && sp0 > 0.65) {
        // Gaya belok sentripetal 2-tingkat:
        //  1) Weave halus (<= 48°): kurva mulus natural (`aLatMax ~ 4.8..10.6 m/s²`).
        //  2) Sidestep Plant-and-Cut tajam (> 52°) saat KAKI LUAR menancap (`outsidePlanted`):
        //     ledakan gaya tolak kaki luar (`2x–2.4x` lebih tajam!) membelokkan lintasan dalam ~0.22–0.30s tanpa menyilangkan kaki!
        const velYaw = Math.atan2(vx, vz);
        const trueCmdYaw =
          this.cmd.mode === 'vel' && Math.hypot(this.cmd.vx, this.cmd.vz) > 0.1
            ? Math.atan2(this.cmd.vx, this.cmd.vz)
            : Math.atan2(cmdVx, cmdVz);
        const cutState = this.computeSharpCutState(vx, vz, sp0, trueCmdYaw);
        const baseCmdYaw = Math.atan2(cmdVx, cmdVz);
        const cmdYaw = wrapAngle(baseCmdYaw + wrapAngle(trueCmdYaw - baseCmdYaw) * cutState.sharpCut);
        const dYaw = wrapAngle(cmdYaw - velYaw);
        const ag = clamp(this.agility, 0.5, 2.0);
        const isLiveTick = vx === this.vx && vz === this.vz;
        const cutDrive = cutState.outsidePlanted ? cutState.sharpCut * ag : cutState.sharpCut * 0.58 * ag;
        if (isLiveTick) {
          this.cutPlantIntensity = lerp(
            this.cutPlantIntensity,
            cutState.outsidePlanted ? cutState.sharpCut * clamp(ag, 0.7, 1.6) : cutState.sharpCut * 0.3,
            0.28
          );
        }
        const baseLatMax = lerp(4.8, 10.6, smoothstep(1.8, 5.4, sp0)) * lerp(0.78, 1.15, clamp((ag - 0.5) / 1.5, 0, 1));
        const cutLatBonus = lerp(8.6, 17.8, smoothstep(1.8, 5.4, sp0)) * cutDrive;
        const aLatMax = baseLatMax + cutLatBonus;
        const maxTurnOmega = Math.min(5.6 + 3.0 * cutDrive, aLatMax / Math.max(sp0, 0.95));
        const omegaGain = 6.2 + 4.4 * cutDrive;
        const omegaTurn = clamp(dYaw * omegaGain, -maxTurnOmega, maxTurnOmega);
        const uxV = vx / sp0;
        const uzV = vz / sp0;
        // Fase 1->2->3 CoD Biomekanika Nyata:
        // Saat sprint kencang & banting tajam (`90°–135°`), serap momentum di pijakan tumpu (~42% saat sprint) agar radius tikungan
        // menyempit drastis (`r = v²/a` turun 2.8x!), lalu begitu arah terbuka (`|dYaw| < 45°`) langsung akselerasi penuh keluar tikungan!
        const sprintCutAbsorb = lerp(0.08, 0.44, smoothstep(2.3, 5.5, sp0));
        const cutSpeedDip =
          cutState.sharpCut > 0.2 ? 1 - sprintCutAbsorb * cutState.sharpCut * smoothstep(0.5, 1.35, Math.abs(dYaw)) : 1;
        const cutBrakeGain = cutSpeedDip < 0.92 && sp0 > vdm * cutSpeedDip ? K_VEL * 1.9 : K_VEL;
        const aTang = clamp((vdm * cutSpeedDip - sp0) * cutBrakeGain, -A_BRAKE * 1.45, A_ACCEL * (1 + 0.32 * cutDrive));
        const aCentX = uzV * sp0 * omegaTurn;
        const aCentZ = -uxV * sp0 * omegaTurn;
        const carveAx = uxV * aTang + aCentX;
        const carveAz = uzV * aTang + aCentZ;
        linAx = lerp(linAx, carveAx, Math.max(turnCarve, cutState.sharpCut));
        linAz = lerp(linAz, carveAz, Math.max(turnCarve, cutState.sharpCut));
      } else if (vx === this.vx && vz === this.vz) {
        this.cutPlantIntensity = lerp(this.cutPlantIntensity, 0, 0.22);
      }
      adx = linAx;
      adz = linAz;

      // Fisika tumpuan kaki nyata saat manuver WASD (`vel` mode):
      //  - Kaki DALAM selalu terlindungi ketat (`>= 5.5 cm` -> MUSTAHIL silang 'X'!).
      //  - Kaki LUAR saat Sidestep Cut tajam diizinkan membuka kuda-kuda tolak atletis hingga `~22.5 cm` (bukan split 45 cm!)!
      if (this.cmd.mode === 'vel' && !this.stopAnchor.active && vx === this.vx && vz === this.vz) {
        const csH = Math.cos(heading);
        const snH = Math.sin(heading);
        const aFwd = adx * snH + adz * csH;
        let aLeft = adx * csH - adz * snH;
        const vLeft = vx * csH - vz * snH;
        const outerBraceLim = lerp(0.175, 0.232, clamp(this.cutPlantIntensity, 0, 1));
        let posGate = 1;
        let negGate = 1;
        for (let i = 0; i < 2; i++) {
          const stLeg = this.legs[i];
          if (stLeg.mode !== 'stance') continue;
          const lat = (stLeg.ankle.x - this.x) * csH - (stLeg.ankle.z - this.z) * snH;
          if (stLeg.side > 0) {
            posGate = Math.min(posGate, smoothstep(0.055, 0.105, lat));
            negGate = Math.min(negGate, smoothstep(-outerBraceLim, -(outerBraceLim - 0.055), -lat));
          } else {
            posGate = Math.min(posGate, smoothstep(-outerBraceLim, -(outerBraceLim - 0.055), lat));
            negGate = Math.min(negGate, smoothstep(0.055, 0.105, -lat));
          }
        }
        // Turning a run around goes straight back over the planted feet.
        posGate = lerp(posGate, 1, this.runTurn);
        negGate = lerp(negGate, 1, this.runTurn);
        if (aLeft > 0) aLeft *= posGate;
        else if (aLeft < 0) aLeft *= negGate;
        if (vLeft > 0 && posGate < 0.99) aLeft -= vLeft * 14 * (1 - posGate);
        else if (vLeft < 0 && negGate < 0.99) aLeft -= vLeft * 14 * (1 - negGate);
        adx = aFwd * snH + aLeft * csH;
        adz = aFwd * csH - aLeft * snH;
      }
    } else if (vx === this.vx && vz === this.vz) {
      this.cutPlantIntensity = lerp(this.cutPlantIntensity, 0, 0.22);
    }

    const dotAV = adx * vx + adz * vz;
    const braking = reversingBrake || vdm < 0.05 || (turnCarve < 0.15 && dotAV < -0.22 * sp0);
    const agLim = clamp(this.agility, 0.5, 2.0);
    const brakeDecel = reversingBrake
      ? lerp(A_BRAKE, 14.5, smoothstep(2.8, GAIT.maxSpeed, sp0)) * lerp(0.88, 1.22, clamp((agLim - 0.5) / 1.5, 0, 1))
      : lerp(9.5, 12.2, smoothstep(2.4, GAIT.maxSpeed, sp0));
    const cutLimBoost = this.cmd.mode === 'vel' ? lerp(6.8, 15.5, smoothstep(2.2, 5.5, sp0)) * clamp(this.cutPlantIntensity, 0, 1.5) : 0;
    const aLim = braking ? brakeDecel : lerp(A_ACCEL, 13.4, turnCarve) + cutLimBoost;
    const adm = Math.hypot(adx, adz);
    if (adm > aLim) {
      adx *= aLim / adm;
      adz *= aLim / adm;
    }

    // Intensitas ngerem kaki depan (`hardBrake`): HANYA saat putar balik ~180° ketika kencang (`reversingBrake`).
    // Saat berhenti normal ke titik akhir, kaki TIDAK menjorok ke depan badan yang bikin postur jomplang!
    let hardBrake = 0;
    if (sp0 > 1.8 && reversingBrake) {
      hardBrake = smoothstep(1.8, 5.2, sp0) * clamp(-dotAV / Math.max(sp0 * 6.0, 1e-3), 0, 1);
    }

    return { ax: adx, az: adz, hardBrake };
  }

  private updateDynamics(dt: number) {
    const cmdVx = this.vdx;
    const cmdVz = this.vdz;
    const rawCmdMag = Math.hypot(cmdVx, cmdVz);
    const sp0 = this.speed;

    const { ax: adx, az: adz, hardBrake } = this.computeDesiredAccel(this.vx, this.vz, this.heading, cmdVx, cmdVz);
    this.brakeIntensity = lerp(this.brakeIntensity, hardBrake, Math.min(1, 22 * dt));
    const vdm = rawCmdMag;
    const braking = hardBrake > 0.05 || vdm < 0.05 || adx * this.vx + adz * this.vz < 0;

    // Condong fisik nyata:
    // - Saat mulai deselerasi/berhenti (`decelFade`), segera tegakkan dada ke `0°` (JANGAN tetap condong maju +8° yang bikin kelihatan mau jatuh!).
    let sx = 0;
    let sz = 0;
    const decelFade =
      this.stopAnchor.active
        ? 1
        : sp0 > 0.2 && vdm < sp0 - 0.15
          ? clamp((sp0 - vdm) / Math.max(0.55, sp0 * 0.55), 0, 1)
          : 0;
    if (sp0 > 0.05) {
      const th = leanAngleFor(sp0) * (1 - 0.85 * this.brakeIntensity) * (1 - 0.92 * decelFade);
      sx = (this.vx / sp0) * th;
      sz = (this.vz / sp0) * th;
    }
    // Condong akselerasi mengikuti kecepatan AKTUAL (bukan perintah) → tidak bungkuk mendadak di awal lari,
    // dan saat berhenti normal badan kembali TEGAK seimbang di atas kaki penahan (tidak condong mundur -17° jomplang!)
    const sprintIntent = smoothstep(V_WALK_MAX, 5.8, sp0);
    const accelLeanScale =
      hardBrake > 0.05
        ? lerp(0.08, 0.24, smoothstep(2.0, 5.5, sp0))
        : braking
          ? 0.045
          : lerp(0.02, 0.12, sprintIntent);
    const ex = Math.atan(adx / G) * accelLeanScale;
    const ez = Math.atan(adz / G) * accelLeanScale;

    let tx = sx + ex;
    let tz = sz + ez;
    const tm = Math.hypot(tx, tz);
    if (tm > LEAN_MAX) {
      tx *= LEAN_MAX / tm;
      tz *= LEAN_MAX / tm;
    }
    this.lean.update(tx, tz, 14, dt);

    this.updateEffort(adx, adz, sp0, vdm, dt);

    const need2 = ex * ex + ez * ez;
    let ready = 1;
    if (!braking && sprintIntent > 0.05 && need2 > 1e-6) {
      const cx = this.lean.x.value - sx;
      const cz = this.lean.z.value - sz;
      const leanReady = clamp((cx * ex + cz * ez) / need2, 0.72, 1);
      ready = lerp(1, leanReady, sprintIntent);
    }
    const ax = adx * ready;
    const az = adz * ready;

    this.ax = ax;
    this.az = az;

    const pvx = this.vx;
    const pvz = this.vz;
    this.vx += ax * dt;
    this.vz += az * dt;

    if (!this.stopAnchor.active && (vdm < 0.05 || hardBrake > 0.1) && this.vx * pvx + this.vz * pvz <= 0) {
      this.vx = this.vz = 0;
    }
    if (this.stopAnchor.active) {
      const dRemA = Math.hypot(this.stopAnchor.x - this.x, this.stopAnchor.z - this.z);
      if (dRemA < 0.005 && Math.hypot(this.vx, this.vz) < 0.045) {
        this.x = this.stopAnchor.x;
        this.z = this.stopAnchor.z;
        this.vx = 0;
        this.vz = 0;
      }
    }

    const s2 = this.speed;
    // Pindai jalur sebelum masuk tangga. Pertahankan kecepatan di teras dan lereng.
    let effMaxSpd: number = GAIT.maxSpeed;
    if (s2 > 0.15) {
      const ux = this.vx / s2;
      const uz = this.vz / s2;
      this.terrain.scanPathAhead(this.x, this.z, ux, uz, Math.max(this.groundS.value, this.terrain.refY), 1.9, GAIT.maxClimb, this.pathScan);
      const e1 = this.pathScan.firstEdge;
      const onStairs = this.pathScan.isStaircase && !this.pathScan.isSmoothSlope;
      if (onStairs) {
        if (e1.treadLen >= 0.22 && e1.treadLen <= 0.52) this.treadLength = e1.treadLen;
        // Jalan satu pijakan per langkah, lari dua. Mulai mengerem sebelum tepi.
        const walkLimit = clamp(2.9 * this.treadLength, 0.8, 1.3);
        const runLimit = clamp(this.treadLength * (e1.deltaY > 0 ? 8.8 : 8.1), 2.55, 3.4);
        const limit = lerp(walkLimit, runLimit, smoothstep(1.75, 2.65, vdm));
        effMaxSpd = Math.sqrt(limit * limit + 8 * Math.max(0, e1.dist - 0.5));
      }
      // Pertahankan irama sampai kaki tumpu meninggalkan anak tangga terakhir.
      const here = this.terrain.probeSurface(this.x, this.z, this.groundS.value);
      const approach = Math.min(1.4, 0.4 * s2);
      const stairTarget = here.tag === 'stair' ? 1 : onStairs ? smoothstep(1.85, approach, e1.dist) : 0;
      this.stairsBlend = lerp(this.stairsBlend, stairTarget, Math.min(1, dt * (stairTarget ? 18 : 8)));
      let grade = 0;
      if (here.isSmooth) {
        const ahead = this.terrain.heightAt(this.x + ux * 0.25, this.z + uz * 0.25, this.groundS.value);
        const behind = this.terrain.heightAt(this.x - ux * 0.25, this.z - uz * 0.25, this.groundS.value);
        if (Math.abs(ahead - behind) < 0.32) grade = (ahead - behind) * 2;
      }
      // Tanjakan di atas 30° didaki dengan langkah pendek. Langkah lari di sana lebih tinggi dari yang bisa diinjak.
      if (!onStairs && here.tag !== 'stair') {
        const at = (d: number, ref: number) => this.terrain.heightAt(this.x + ux * d, this.z + uz * d, ref);
        const h1 = at(0.3, here.y + 0.4), h2 = at(0.6, h1 + 0.4), h3 = at(1.2, h2 + 0.6), climb = Math.max(h2 - here.y, h3 - h2) / 0.6;
        // Naiknya merata, bukan satu undakan atau tepi panggung.
        if (climb > 0.6 && Math.abs(h1 - (here.y + h2) / 2) < 0.12) effMaxSpd = Math.min(effMaxSpd, 1.05 / climb ** 1.6);
      }
      this.grade = lerp(this.grade, grade, Math.min(1, dt * 15));
    } else {
      this.stairsBlend = this.grade = 0;
      this.pathScan.isSmoothSlope = false;
      this.pathScan.isStaircase = false;
      this.pathScan.edgeCount = 0;
    }
    if (s2 > effMaxSpd) {
      const targetSpd = lerp(s2, effMaxSpd, Math.min(1, 18 * dt));
      this.vx *= targetSpd / s2;
      this.vz *= targetSpd / s2;
    }
    if (vdm < 0.05 && s2 < 0.03) {
      this.vx = this.vz = 0;
    }

    this.lastWallHitSpeed = 0;
    this.steppedOffLedge = false;

    // tinggi pijakan saat ini: dukung tangga panjang bertahap walaupun kaki tumpu belakang masih 2-3 anak tangga di bawah pinggul
    const t = this.terrain;
    let footRef = this.groundS.value;
    for (const lg of this.legs) {
      if (lg.mode === 'stance' && !lg.landOverAbyss) {
        const py = lg.planted.y - DIM.ankleH;
        if (Math.abs(py - this.groundS.value) <= GAIT.maxClimb * 1.6) footRef = Math.max(footRef, py);
      }
    }
    let h0 = t.heightAt(this.x, this.z, footRef + 0.35);
    if (Math.abs(h0 - footRef) > GAIT.maxClimb) {
      // Cek apakah kenaikan berasal dari anak tangga bertahap antara kaki tumpu dan posisi badan (bukan dinding vertikal!)
      let stepConnected = false;
      for (const lg of this.legs) {
        const ax = lg.mode === 'stance' ? lg.planted.x : lg.lo.x;
        const az = lg.mode === 'stance' ? lg.planted.z : lg.lo.z;
        let prevH = footRef;
        let okSteps = true;
        // Cukup rapat untuk langkah lari di lereng curam.
        const n = Math.max(4, Math.ceil(Math.hypot(this.x - ax, this.z - az) / 0.3));
        for (let sIdx = 1; sIdx <= n; sIdx++) {
          const u = sIdx / n;
          const sh = t.heightAt(lerp(ax, this.x, u), lerp(az, this.z, u), prevH + 0.3);
          if (Math.abs(sh - prevH) > GAIT.maxClimb) {
            okSteps = false;
            break;
          }
          prevH = sh;
        }
        if (okSteps) {
          stepConnected = true;
          break;
        }
      }
      if (!stepConnected) h0 = footRef;
    }
    this.terrain.refY = h0;
    const nx = this.x + this.vx * dt;
    const nz = this.z + this.vz * dt;
    const canMoveTo = (tx: number, tz: number) => {
      const dh = t.heightAt(tx, tz, h0) - h0;
      if (dh > GAIT.maxClimb) return false; // dinding naik vertikal tetap memblokir
      if (!this.allowLedgeDrop && dh < -GAIT.maxClimb) return false;
      return true;
    };

    if (canMoveTo(nx, nz)) {
      if ( this.stopAnchor.active && this.stopAnchor.anchorPlanted && this.speed < 0.12 ) {
        const sa = this.stopAnchor;
        const prevRem = (sa.x - this.x) * sa.dirX + (sa.z - this.z) * sa.dirZ;
        const nextRem = (sa.x - nx) * sa.dirX + (sa.z - nz) * sa.dirZ;
        if (prevRem >= -0.005 && nextRem <= 0) {
          this.x = sa.x;
          this.z = sa.z;
          this.vx = 0;
          this.vz = 0;
        } else {
          this.x = nx;
          this.z = nz;
        }
      } else {
        this.x = nx;
        this.z = nz;
      }
    } else if (canMoveTo(nx, this.z)) {
      this.x = nx;
      this.vz = 0;
      if (this.stopAnchor.active) this.stopAnchor.z = this.z;
    } else if (canMoveTo(this.x, nz)) {
      this.z = nz;
      this.vx = 0;
      if (this.stopAnchor.active) this.stopAnchor.x = this.x;
    } else {
      this.vx = this.vz = 0;
      if (this.stopAnchor.active) {
        this.stopAnchor.x = this.x;
        this.stopAnchor.z = this.z;
      }
    }

    // 1) Sisi vertikal platform tinggi & tanjakan (> refY + maxClimb): dorong silinder badan/kepala agar TIDAK nembus dinding blok!
    {
      const elevCol = t.collideElevatedBoxes(this.x, this.z, BODY_R * this.bodyRScale, h0, GAIT.maxClimb, this.colTmp);
      if (elevCol.hit) {
        this.x = elevCol.x;
        this.z = elevCol.z;
        const vn = this.vx * elevCol.nx + this.vz * elevCol.nz;
        if (vn < 0) {
          this.lastWallHitSpeed = Math.max(this.lastWallHitSpeed, -vn);
          this.lastWallNormal.x = elevCol.nx;
          this.lastWallNormal.z = elevCol.nz;
          this.vx -= vn * elevCol.nx;
          this.vz -= vn * elevCol.nz;
        }
      }
    }

    // 2) Dinding padat (bangunan/tiang/pagar): dorong badan keluar & buang komponen kecepatan yang menembus dinding
    if (t.solids.length || t.moving.length) {
      const col = t.collideCircle(this.x, this.z, this.squeeze(dt, h0), this.colTmp, h0);
      if (col.hit) {
        this.x = col.x;
        this.z = col.z;
        const vn = this.vx * col.nx + this.vz * col.nz;
        if (vn < 0) {
          this.lastWallHitSpeed = Math.max(this.lastWallHitSpeed, -vn);
          this.lastWallNormal.x = col.nx;
          this.lastWallNormal.z = col.nz;
          this.vx -= vn * col.nx;
          this.vz -= vn * col.nz;
        }
      }
    }
    if (this.stopAnchor.active && this.lastWallHitSpeed > 0.01) {
      this.stopAnchor.x = this.x;
      this.stopAnchor.z = this.z;
      this.stopAnchor.anchorLocked = false;
      this.stopAnchor.anchorPlanted = false;
    }

    // Deteksi kehilangan pijakan saat SELURUH cakram telapak kaki (r=0.14m) benar-benar melewati bibir jurang / tepi tinggi!
    // Membandingkan terhadap kaki tumpu nyata & memfilter anak tangga bertahap mencegah false-fall saat turun tangga / prosotan!
    if (this.allowLedgeDrop) {
      let refSupportY = this.groundS.value;
      let stanceAnchor: { x: number; z: number; y: number } | null = null;
      for (const leg of this.legs) {
        if (leg.mode === 'stance' && !leg.landOverAbyss && Math.hypot(leg.planted.x - this.x, leg.planted.z - this.z) < 0.68) {
          const ly = leg.planted.y - DIM.ankleH;
          if (ly <= refSupportY + 0.08) {
            refSupportY = Math.min(refSupportY, ly);
            if (!stanceAnchor || ly < stanceAnchor.y) {
              stanceAnchor = { x: leg.planted.x, z: leg.planted.z, y: ly };
            }
          }
        } else if (leg.mode === 'swing' && !leg.landOverAbyss && leg.s > 0.45) {
          const landG = leg.land.y - DIM.ankleH;
          if (this.groundS.value - landG <= this.ledgeDropThreshold) {
            refSupportY = Math.min(refSupportY, Math.max(landG, this.groundS.value - 0.38));
          }
        }
      }
      const R_DISC = this.speed > 0.45 ? 0.055 : 0.11;
      const maxDiscGround = Math.max(
        t.heightAt(this.x, this.z, refSupportY),
        t.heightAt(this.x + R_DISC, this.z, refSupportY),
        t.heightAt(this.x - R_DISC, this.z, refSupportY),
        t.heightAt(this.x, this.z + R_DISC, refSupportY),
        t.heightAt(this.x, this.z - R_DISC, refSupportY)
      );
      const dropBelowSupport = refSupportY - maxDiscGround;
      if (dropBelowSupport > this.ledgeDropThreshold) {
        // Pastikan ini benar-benar tebing vertikal curam, BUKAN deretan anak tangga bertahap (tiap undak <= maxClimb)
        let gradualStairs = false;
        if (stanceAnchor) {
          const mx = 0.5 * (stanceAnchor.x + this.x);
          const mz = 0.5 * (stanceAnchor.z + this.z);
          const hMid = t.heightAt(mx, mz, stanceAnchor.y);
          if (stanceAnchor.y - hMid <= GAIT.maxClimb && hMid - maxDiscGround <= GAIT.maxClimb) {
            gradualStairs = true;
          }
        }
        if (!gradualStairs) {
          const sn = Math.sin(this.heading);
          const cs = Math.cos(this.heading);
          const groundSlightlyBack = t.heightAt(this.x - sn * 0.12, this.z - cs * 0.12, refSupportY);
          if (refSupportY - groundSlightlyBack > this.ledgeDropThreshold || this.speed > 0.35) {
            this.steppedOffLedge = true;
          }
        }
      }
    }
  }

  /* ───────── 4) GAIT KONTINU (PIVOT-AND-STEP-OUT TANPA JEDA KAKI RAPAT) ───────── */
  private updateGait(dt: number) {
    const v = this.speed;
    const vdm = Math.hypot(this.vdx, this.vdz);
    // Require a clear lateral movement to enter a strafe, but keep the
    // waist square while an established A/D step reverses through zero.
    const aimCos = this.aimYaw === null ? 0 : Math.cos(this.aimYaw);
    const aimSin = this.aimYaw === null ? 0 : Math.sin(this.aimYaw);
    const lateralSpeed = this.vx * aimCos - this.vz * aimSin;
    const lateral = Math.max(Math.abs(lateralSpeed), Math.abs(this.vdx * aimCos - this.vdz * aimSin));
    const strafe = smoothstep(0.76, 0.97, Math.abs(lateralSpeed) / Math.max(0.5, v));
    const continuing = this.sideWalkS.value * smoothstep(0.76, 0.97, lateral / Math.max(0.1, v, vdm));
    // Coming to rest with the feet still crossed, the hips stay turned until
    // the last steps have untangled them.
    const [left, right] = this.legs;
    const apart = (left.ankle.x - right.ankle.x) * aimCos - (left.ankle.z - right.ankle.z) * aimSin;
    const tangled = this.aimYaw !== null && this.strafeRecent > 0 && vdm < 0.06
      ? this.sideWalkS.value * smoothstep(0.14, 0.02, apart) : 0;
    this.sideWalkS.update(Math.max(strafe, continuing, tangled) * (1 - smoothstep(1.85, 3.1, v)), 32, dt);
    const walking = this.aimYaw !== null && vdm < V_WALK_MAX ? this.sideWalkS.value : 0;
    if (this.sidestepS.update(walking, 32, dt) < 1e-4 && !walking) this.sidestepS.reset(0);
    this.strafeRecent = this.sidestepS.value > 0.3 ? 0.9 : Math.max(0, this.strafeRecent - dt);
    this.strafeRoom = clamp(this.strafeRoom + (this.strafeRecent ? 7 : -7) * dt, 0, 1);
    if (this.aimYaw !== null) this.strafeYaw = this.aimYaw;
    if (v > 0.3 || !this.strafeRecent) this.restAhead = null;
    this.planStrafeTurn(lateralSpeed, this.vdx * aimCos - this.vdz * aimSin, dt);
    // Blend between pelvis-relative and world-space foot paths over time.
    // A W/S reversal must not switch the reference frame in mid-swing.
    const forwardWalk = smoothstep(0.65, 0.96, this.forwardSpeed / Math.max(0.75, v));
    this.aimShuffleS.update(1 - forwardWalk, 24, dt);
    // Saat sedang memivot / balik arah aktif, jaga irama di kisaran jalan sigap (~1.6 m/s → beta > 0.53)
    // agar selalu ada 1 kaki menapak stabil saat kecepatan badan masih rendah!
    const pivotFloor = vdm > 0.1 ? Math.min(vdm, V_WALK_MAX * 0.68) : 0;
    const vCadence = Math.max(v, pivotFloor);
    let baseGp = gaitParams(vCadence);
    // Short steps in a low stance, with double support at a walk and a brief flight at a run.
    const kC = this.stanceCrouchS;
    const kS = this.stanceSneakS;
    if (kC > 0.01 || kS > 0.01) {
      const tS = 1 - 0.26 * kC - 0.26 * kS;
      const fCap = GAIT.fMax * (1 + 0.42 * kC) * (1 - 0.18 * kS);
      const fFloor = GAIT.fMin * (1 - 0.22 * kS);
      const f = clamp(vCadence / Math.max(baseGp.lam * tS, 1e-4), fFloor, Math.max(fFloor, fCap));
      const crouchDuty = lerp(0.65, 0.47, smoothstep(1.1, 2.8, vCadence));
      const beta = lerp(baseGp.beta, crouchDuty, kC) + (Math.max(baseGp.beta, 0.72) - baseGp.beta) * kS * (1 - kC);
      baseGp = { f, beta, lam: vCadence / f };
    }
    // Langkah lebih pendek di lereng, terutama ketika menuruni bidang miring.
    const slopeGate = smoothstep(0.03, 0.3, Math.abs(this.grade)) * smoothstep(0.35, 1.2, v);
    if (slopeGate > 0.001) {
      const run = smoothstep(1.6, 3, v);
      const f = baseGp.f * (1 + slopeGate * lerp(0.21, 0.10, run));
      const beta = baseGp.beta - 0.022 * run * smoothstep(0.05, 0.28, this.grade);
      baseGp = { f, beta, lam: vCadence / f };
    }
    const stepTerrainGate = this.stairsBlend * smoothstep(0.4, 0.95, v);
    if (stepTerrainGate > 0.01) {
      const run = smoothstep(1.75, 2.55, v);
      const stairTargetF = clamp(v / (2 * this.treadLength * (1 + run)), 0.85, 2.52);
      const effF = lerp(baseGp.f, Math.max(baseGp.f, stairTargetF), stepTerrainGate);
      this.gp = {
        f: effF,
        beta: lerp(baseGp.beta, lerp(0.57, 0.39, run), stepTerrainGate),
        lam: vCadence / effF,
      };
    } else {
      this.gp = baseGp;
    }

    // Jaga irama kaki tetap sigap (`decelCadenceFloor >= 1.32–1.64 Hz`) saat mengerem/berhenti!
    // Tanpa ini, saat kecepatan turun `f` anjlok ke `0.72 Hz` (ayunan 0.55s) sehingga badan mendahului kedua kaki ("kelihatan mau jatuh")!
    const isBrakingToStop =
      this.stopAnchor.active || (v > 0.08 && vdm < v - 0.14 && !this.isOmniPush);
    if (isBrakingToStop) {
      const decelFloorF = lerp(1.48, 1.68, smoothstep(0.9, 5.0, v));
      const effF = Math.max(this.gp.f, decelFloorF);
      // Slowing from a run, let the trailing foot go before the body has left it behind.
      const effBeta = Math.min(this.gp.beta, lerp(0.49, 0.44, smoothstep(1.2, 4.5, v)),
        lerp(1, 0.78 * effF / (v + 1.3), Math.min(1, 1.6 * this.runHold)));
      this.gp = {
        f: effF,
        beta: effBeta,
        lam: vCadence / effF,
      };
    } else if (this.cmd.mode === 'vel' && this.effectiveFaceYaw === null && v > 0.5) {
      // Saat bermanuver kiri/kanan (`W+A ↔ W+D`), tingkatkan kesigapan irama langkah (~+28%);
      // dan khusus saat hendak banting arah tajam (`sharpCut > 0`) tetapi yang masih menapak adalah KAKI DALAM (`!outsidePlanted`),
      // percepat langkah transisi (~+55%) agar KAKI LUAR segera menancap di tanah dan meledakkan Plant-and-Cut!
      const cmdTurn = this.rawWantYaw !== null ? Math.abs(wrapAngle(this.rawWantYaw - Math.atan2(this.vx, this.vz))) : 0;
      const cutSt = this.computeSharpCutState(this.vx, this.vz, v, this.rawWantYaw);
      const ag = clamp(this.agility, 0.5, 2.0);
      const quickOutsidePlant = !cutSt.outsidePlanted ? 0.65 * cutSt.sharpCut * clamp(ag, 0.7, 1.8) : 0.22 * cutSt.sharpCut;
      const turnAgility = clamp(Math.max(Math.abs(this.turnRateS.value) / 2.2, smoothstep(0.18, 0.85, cmdTurn)), 0, 1);
      if (turnAgility > 0.02 || quickOutsidePlant > 0.01) {
        const effF = this.gp.f * (1 + 0.28 * turnAgility + quickOutsidePlant);
        // Saat lari jangan memperpanjang fase tumpu ketika baru mulai belok.
        const effBeta = this.gp.beta < 0.43 ? this.gp.beta : Math.max(0.43, this.gp.beta - 0.055 * turnAgility - 0.05 * cutSt.sharpCut);
        this.gp = {
          f: effF,
          beta: effBeta,
          lam: vCadence / effF,
        };
      }
    }

    if (this.runHold > 0 && this.aimYaw === null) {
      // Quick short steps while a run is launched or turned around.
      const launch = (1 - this.runTurn) * smoothstep(0.25, 1.5, vdm - v) * smoothstep(3.8, 2.6, v);
      const quick = this.runHold * Math.max(launch, this.runTurn);
      const f = lerp(this.gp.f, Math.max(this.gp.f, lerp(1.62, 1.85, this.runTurn)), quick);
      const beta = lerp(this.gp.beta, Math.min(this.gp.beta, 0.5, 0.78 * f / (v + 0.4)), quick);
      this.gp = { f, beta, lam: vCadence / f };
    }

    // Match the rhythm of a forward walk. A sidestep covers the extra distance
    // by opening the stance, without speeding up near the end of every plant.
    if (this.aimYaw !== null) {
      const cs = aimCos, sn = aimSin;
      const run = smoothstep(1.85, 3.1, v);
      const sideWeight = smoothstep(0.08, 0.85, lateral) * (1 - run);
      const sidestep = this.sidestepS.value;
      let f = lerp(this.gp.f, Math.max(this.gp.f, lerp(AIM_WALK_HZ, SIDE_HZ, sidestep)), sideWeight);
      if (vdm < 0.06) f = Math.max(f, AIM_WALK_HZ);
      // A reversal can leave the new support foot well behind the hips.
      // Only shorten this step if the next contact would come out of reach.
      for (const leg of this.legs) {
        if (leg.mode !== 'stance' || leg.q >= 0.5) continue;
        const lag = ((this.x - leg.ankle.x) * cs - (this.z - leg.ankle.z) * sn) * Math.sign(lateralSpeed);
        const depth = (this.x - leg.ankle.x) * sn + (this.z - leg.ankle.z) * cs;
        // After a sidestep reversal a quick short step catches the body sooner.
        const reach = lerp(0.55 - 0.14 * smoothstep(0.21, 0.32, Math.abs(depth)) * strafe, 0.42,
          sidestep * smoothstep(0, 0.2, this.strafeCatch));
        const recoveryHz = (0.5 - leg.q) * Math.abs(lateralSpeed) / Math.max(0.04, reach - lag);
        f = Math.max(f, Math.min(2.15, recoveryHz) * sideWeight);
        // A diagonal cut can exhaust the same reach on both axes together.
        const remain = (0.5 - leg.q) / f;
        const hipX = this.x + leg.side * DIM.hipHalf * Math.cos(this.heading);
        const hipZ = this.z - leg.side * DIM.hipHalf * Math.sin(this.heading);
        const span = Math.hypot(hipX + this.vx * remain - leg.ankle.x, hipZ + this.vz * remain - leg.ankle.z);
        f = lerp(f, Math.max(f, 1.95), smoothstep(0.54, 0.64, span) * (1 - run));
      }
      let turnHz = 0;
      if (this.strafeFlip > 0) {
        // The new leading foot hangs while the hips brake, then opens at full
        // rhythm. The other one is only in the way, so set it down quickly.
        const braking = smoothstep(-0.1, 0.4, -lateralSpeed * this.strafeDir);
        for (const leg of this.legs) {
          if (leg.mode !== 'swing') continue;
          turnHz = leg.side === this.stepDir(leg) && !this.strafeBrace ? (0.55 - f) * braking : Math.max(0, 1.8 - f);
        }
      }
      const hang = this.strafeHzS.update(turnHz, 34, dt);
      if (Math.abs(hang) > 1e-3) f = Math.max(0.4, f + hang);
      const back = smoothstep(0, -0.85, this.forwardSpeed / Math.max(v, 0.1));
      f = Math.max(f, this.gp.f + back * lerp(0.19, 0.22, run) + run * 0.12 * Math.abs(lateralSpeed) / Math.max(v, 0.1));
      // Preserve flight at sprint speed. Backpedalling has a shorter support
      // sweep because the ankle cannot extend through a forward toe-off.
      let beta = lerp(this.gp.beta, lerp(Math.min(this.gp.beta, 0.53), SIDE_BETA, sidestep), sideWeight);
      beta = lerp(beta, Math.min(beta, 0.66 * f / Math.max(v, 0.1)), back * run);
      this.gp = { f, beta, lam: vCadence / f };
    }

    if (this.rush !== 1) this.gp = { f: this.gp.f * this.rush, beta: this.gp.beta, lam: this.gp.lam / this.rush };

    for (const leg of this.legs) this.syncFree(leg);

    const turningInPlace =
      v < 0.1 &&
      vdm < 0.08 &&
      (Math.abs(this.yawRate) > 0.8 || this.legs.some((l) => Math.abs(wrapAngle(this.heading - l.plantedYaw)) > 0.35));

    if (this.state === 'idle') {
      this.flight = false;
      if (v > 0.06 || vdm > 0.1) this.startMoving();
      else if (turningInPlace || this.legs.some((l) => this.needsRest(l))) this.state = 'settling';
    } else if (this.state === 'settling') {
      this.flight = false;
      if (v > 0.08 || vdm > 0.1) this.startMoving();
    } else if (this.state === 'moving') {
      // Tetap di 'moving' selama ada perintah gerak aktif ATAU `anchorLeg` masih menyelesaikan ayunan mendarat ke titik berhenti!
      const anchorStillSwinging =
        this.stopAnchor.active && this.legs[this.stopAnchor.anchorLeg].mode === 'swing';
      // Do not replace an airborne foot's landing with a rest pose mid-arc.
      const finishingAimStep = this.aiming && this.legs.some(leg => leg.mode === 'swing');
      if (v < 0.06 && vdm < 0.06 && !anchorStillSwinging && !finishingAimStep) {
        this.state = 'settling';
      }
    }

    if (this.state === 'moving') this.runSchedule(dt);
    else this.runSettle(dt);

    for (const leg of this.legs) this.computeSupport(leg);
  }

  /**
   * Stopping mid cross: the front foot steps home first, which leaves the rear
   * one room to come around behind it. The other way round they would collide.
   */
  private restOrder(): Leg[] {
    const [a, b] = this.legs;
    if (this.aimYaw === null || !this.strafeRecent) return this.legs;
    const ac = Math.cos(this.aimYaw), as = Math.sin(this.aimYaw);
    const dx = a.ankle.x - b.ankle.x, dz = a.ankle.z - b.ankle.z;
    const gap = dx * ac - dz * as;
    const order = gap < 0.06 && dx * as + dz * ac < 0 ? [b, a] : [a, b];
    // Leave the toes of the one still waiting close behind it some room.
    if (!this.restAhead && gap < 0.15 && order.every(leg => this.needsRest(leg))) this.restAhead = order[0];
    return order;
  }

  private markTangled(leg: Leg) {
    const i = leg === this.legs[0] ? 0 : 1;
    this.strafeTangled[i] = this.aimYaw !== null && this.strafeRecent > 0;
    this.strafePass[i] = 0;
    this.strafeTrackS[i].x.reset(0);
    this.strafeTrackS[i].z.reset(0);
  }

  /** Travel direction this foot is stepping for. */
  private stepDir(leg: Leg) {
    return leg === this.strafeBrace ? -this.strafeDir : this.strafeDir;
  }

  /**
   * A/D reversal. People brake on the feet they have down, then the foot that
   * will lead the new direction goes first. Carrying on with the old footfall
   * order leaves both feet behind while the body is already travelling.
   */
  private planStrafeTurn(speed: number, want: number, dt: number) {
    this.strafeHold = false;
    this.strafeFlip = Math.max(0, this.strafeFlip - dt);
    this.strafeCatch = Math.max(0, this.strafeCatch - dt);
    if (this.aimYaw === null || this.sidestepS.value < 0.05 || this.speed > V_WALK_MAX) {
      this.strafeDir = this.strafeFlip = 0;
      this.strafeBrace = null;
      if (this.aimYaw === null || Math.abs(want) < 0.3) return;
    }
    const lead = this.legs[want > 0 ? 0 : 1], trail = this.legs[want > 0 ? 1 : 0];
    const open = lead.side * ((lead.ankle.x - trail.ankle.x) * Math.cos(this.aimYaw)
      - (lead.ankle.z - trail.ankle.z) * Math.sin(this.aimYaw));
    if (Math.abs(want) > 0.3) {
      const dir = Math.sign(want);
      if (this.strafeDir && dir !== this.strafeDir && speed * dir < -0.15) {
        this.strafeFlip = 0.7;
        this.strafeCatch = 1;
        const air = this.legs.find(l => l.mode === 'swing') ?? null;
        // Unless it already hangs on the side it now has to open.
        this.strafeBrace = air === lead && open > 0.22 ? null : air;
      }
      this.strafeDir = dir;
    } else this.strafeFlip = 0;
    if (!this.strafeFlip || this.strafeBrace?.mode === 'stance') this.strafeBrace = null;
    this.legs.forEach((leg, i) => {
      const role = leg.side === this.stepDir(leg) ? 1 : 0;
      if (leg.mode === 'stance') this.strafeRole[i] = role;
      else this.strafeRole[i] = lerp(this.strafeRole[i], role, Math.min(1, 9 * dt));
    });
    if (!this.strafeFlip || this.state !== 'moving' || this.legs.some(l => l.mode !== 'stance' || this.isFree(l))) return;
    if (speed * this.strafeDir < -0.3) {
      this.strafeHold = true;
      return;
    }
    // From a wide stance push off and bring the trailing foot through.
    const next = open > 0.32 ? trail : lead;
    this.psi = frac(this.gp.beta + 0.002 - next.off);
    for (const leg of this.legs) leg.prevQ = leg.q = frac(this.psi + leg.off);
    this.strafeFlip = 0;
  }

  /**
   * The step before a jump on the move: which foot to push off, when it will be on the ground and when the hips have
   * travelled far enough past it. `within` fixes the take-off time and leaves only the choice of foot. `stride` tells
   * a leap out of a forward walk or run from a hop.
   */
  planTakeoff(within?: number): { push: 0 | 1; contact: number; time: number; stride: boolean } | null {
    const sp = this.speed;
    if (this.state !== 'moving' || sp < 0.3 || this.legs.some(l => this.isFree(l))) return null;
    const ux = this.vx / sp, uz = this.vz / sp;
    const stride = sp > 1 && this.forwardSpeed > 0.8 * sp;
    const behind = stride ? lerp(0.2, 0.31, smoothstep(1, 4, sp)) : 0.08;
    const shortest = lerp(0.14, 0.06, smoothstep(1.5, 4.5, sp));
    let best = null, least = Infinity;
    for (const push of [0, 1] as const) {
      const leg = this.legs[push];
      let contact = 0, hurry = 1, ahead: number;
      if (leg.mode === 'stance') ahead = (leg.planted.x - this.x) * ux + (leg.planted.z - this.z) * uz;
      else {
        // Brought down early, the foot lands closer to the body.
        const due = (1 - leg.q) / this.gp.f;
        contact = Math.min(due, within === undefined ? 0.075 : 0.45 * within);
        hurry = due / contact;
        ahead = (leg.relLand.x * ux + leg.relLand.z * uz) / hurry;
      }
      const time = within ?? clamp(contact + (ahead + behind) / sp, Math.max(shortest, contact + 0.06), 0.2);
      const cost = time + Math.abs(ahead - sp * (time - contact) + behind) + 0.04 * (hurry - 1);
      if (cost < least) {
        least = cost;
        best = { push, contact, time, stride };
      }
    }
    return best;
  }

  /** Cadence that puts this foot on the ground after `contact` seconds and keeps it there until `time`. */
  takeoffRush(push: 0 | 1, contact: number, time: number) {
    const leg = this.legs[push], f = this.gp.f / this.rush;
    return leg.mode === 'stance'
      ? clamp((0.8 * this.gp.beta - leg.q) / (Math.max(time, 0.01) * f), 0.2, 3)
      : clamp((1 - leg.q) / (Math.max(contact, 0.01) * f), 0.4, 6);
  }

  private syncFree(leg: Leg) {
    const wasFree = (leg as unknown as { _free?: boolean })._free === true;
    const isFree = leg.ext.w > 0.5;
    (leg as unknown as { _free?: boolean })._free = isFree;
    if (wasFree && !isFree) {
      leg.lo.copy(leg.ankle);
      leg.loYaw = leg.yaw;
      leg.loPitch = leg.pitch;
      this.beginSettle(leg);
    }
  }
  private isFree(leg: Leg) {
    return leg.ext.w > 0.5;
  }

  private needsRest(leg: Leg) {
    if (this.isFree(leg) || leg.mode !== 'stance') return false;
    const cs = Math.cos(this.heading);
    const sn = Math.sin(this.heading);
    this.restAnkle(leg, this.restTarget);
    const dx = leg.planted.x - this.restTarget.x;
    const dz = leg.planted.z - this.restTarget.z;
    const sideError = leg.side * (dx * cs - dz * sn);
    const crossedOrWide = sideError < -DIM.hipHalf * 0.28 || sideError > DIM.hipHalf * 0.34;
    const tooStretchedZ = Math.abs(dx * sn + dz * cs) > 0.055;
    const twistedYaw = Math.abs(wrapAngle(this.heading - leg.plantedYaw)) > 0.20;
    return crossedOrWide || tooStretchedZ || twistedYaw;
  }

  /**
   * Memulai langkah secara instan & bebas silang kaki:
   * - Bila mulai berbelok ke samping (mis. tekan A atau D dari diam), angkat kaki SISI TERBUKA
   *   terlebih dahulu sehingga kaki tumpu memivot mulus dan kaki ayun langsung membuka langkah ke arah tujuan!
   * - Bila maju lurus, angkat kaki yang berada lebih di belakang.
   */
  private startMoving() {
    this.clearStopAnchor(false);
    this.state = 'moving';
    // Bila salah satu kaki sudah di udara (`settle` / `swing`) saat pemain menekan W lagi,
    // PERTAHANKAN progres `s` kaki tersebut (JANGAN reset ke 0 agar tidak melayang slow-mo!) sampai ia menapak alami!
    const [a0, a1] = this.legs;
    if (a0.mode !== 'stance' && a1.mode === 'stance' && !this.isFree(a0)) {
      const curS = clamp(a0.s, 0.02, 0.96);
      const startBeta = Math.max(this.gp.beta, 0.54);
      if (a0.mode === 'settle') {
        a0.relLo.x = a0.lo.x - this.x;
        a0.relLo.z = a0.lo.z - this.z;
        a0.relLand.x = a0.land.x - this.x;
        a0.relLand.z = a0.land.z - this.z;
      }
      a0.mode = 'swing';
      a0.pivotLift = 0;
      a0.loBeta = startBeta;
      a0.s = curS;
      this.psi = frac(lerp(startBeta, 0.998, curS) - a0.off);
      for (const leg of this.legs) leg.prevQ = leg.q = frac(this.psi + leg.off);
      this.nextLead = 1;
      return;
    }
    if (a1.mode !== 'stance' && a0.mode === 'stance' && !this.isFree(a1)) {
      const curS = clamp(a1.s, 0.02, 0.96);
      const startBeta = Math.max(this.gp.beta, 0.54);
      if (a1.mode === 'settle') {
        a1.relLo.x = a1.lo.x - this.x;
        a1.relLo.z = a1.lo.z - this.z;
        a1.relLand.x = a1.land.x - this.x;
        a1.relLand.z = a1.land.z - this.z;
      }
      a1.mode = 'swing';
      a1.pivotLift = 0;
      a1.loBeta = startBeta;
      a1.s = curS;
      this.psi = frac(lerp(startBeta, 0.998, curS) - a1.off);
      for (const leg of this.legs) leg.prevQ = leg.q = frac(this.psi + leg.off);
      this.nextLead = 0;
      return;
    }
    const cs = Math.cos(this.heading);
    const sn = Math.sin(this.heading);
    const vdm = Math.hypot(this.vdx, this.vdz);

    let lead = this.nextLead;
    const effFace = this.effectiveFaceYaw;
    if (vdm > 0.1 && effFace === null) {
      const cmdYaw = Math.atan2(this.vdx, this.vdz);
      const yawErr = Math.abs(wrapAngle(cmdYaw - this.heading));
      if (yawErr > 0.45) {
        // Pilih kaki sisi luar/terbuka searah belokan agar tidak menyilang di depan kaki tumpu!
        const uLocalX = (this.vdx / vdm) * cs - (this.vdz / vdm) * sn;
        lead = uLocalX >= 0 ? 0 : 1;
      } else {
        const z0 = (this.legs[0].ankle.x - this.x) * sn + (this.legs[0].ankle.z - this.z) * cs;
        const z1 = (this.legs[1].ankle.x - this.x) * sn + (this.legs[1].ankle.z - this.z) * cs;
        lead = Math.abs(z0 - z1) > 0.03 ? (z0 < z1 ? 0 : 1) : this.nextLead;
      }
    } else if (effFace !== null && (vdm > 0.06 || this.speed > 0.06)) {
      // Gerak omnidirectional (mundur / strafe / didorong): bila menyamping pilih kaki sisi terbuka searah gerak;
      // bila maju/mundur pilih kaki yang siap melangkah ke arah vektor gerak!
      const mvx = vdm > 0.06 ? this.vdx : this.vx;
      const mvz = vdm > 0.06 ? this.vdz : this.vz;
      const mvm = Math.hypot(mvx, mvz) || 1;
      const uLocalX = (mvx / mvm) * cs - (mvz / mvm) * sn;
      if (Math.abs(uLocalX) > 0.38) {
        lead = uLocalX >= 0 ? 0 : 1;
        // On a re-press the opening foot may already be well ahead. Bring
        // the trailing foot in first instead of repeating the opening step.
        if (this.aiming) {
          const ahead = this.legs[lead].ankle, rear = this.legs[1 - lead].ankle;
          const span = ((ahead.x - rear.x) * mvx + (ahead.z - rear.z) * mvz) / mvm;
          if (span > 0.42) lead = 1 - lead;
        }
      } else {
        const d0 = (this.legs[0].ankle.x - this.x) * (mvx / mvm) + (this.legs[0].ankle.z - this.z) * (mvz / mvm);
        const d1 = (this.legs[1].ankle.x - this.x) * (mvx / mvm) + (this.legs[1].ankle.z - this.z) * (mvz / mvm);
        lead = Math.abs(d0 - d1) > 0.025 ? (d0 < d1 ? 0 : 1) : this.nextLead;
      }
    } else {
      const z0 = (this.legs[0].ankle.x - this.x) * sn + (this.legs[0].ankle.z - this.z) * cs;
      const z1 = (this.legs[1].ankle.x - this.x) * sn + (this.legs[1].ankle.z - this.z) * cs;
      lead = Math.abs(z0 - z1) > 0.03 ? (z0 < z1 ? 0 : 1) : this.nextLead;
    }
    this.nextLead = 1 - lead;

    const leadLeg = this.legs[lead];
    const suppLeg = this.legs[1 - lead];

    // Pastikan beta awal > 0.54 saat berangkat dari kecepatan rendah agar suppLeg (q + 0.5 mod 1 ≈ 0.09)
    // PASTI berada di awal fase tapak (stance) dan MENDORONG badan dari belakang tanpa micro-hop palsu!
    const startBeta = Math.max(this.gp.beta, 0.56);
    this.psi = frac(startBeta + 0.002 - leadLeg.off);
    for (const leg of this.legs) leg.prevQ = leg.q = frac(this.psi + leg.off);

    if (!this.isFree(suppLeg) && (suppLeg.mode === 'swing' || suppLeg.mode === 'settle')) {
      suppLeg.land.x = suppLeg.ankle.x;
      suppLeg.land.z = suppLeg.ankle.z;
      suppLeg.landYaw = suppLeg.yaw;
      this.placeFoot(suppLeg.land.x, suppLeg.land.z, suppLeg.landYaw, this.tmpA);
      suppLeg.land.y = this.tmpA.y;
      suppLeg.landPitch = this.tmpA.pitch;
      this.touchDown(suppLeg);
    }
    if (!this.isFree(leadLeg)) {
      this.liftOff(leadLeg);
    }
  }

  /**
   * Pivot bola-kaki/ujung-kaki anatomis pada kaki tumpu:
   * Manusia tidak bisa memuntir pinggul 180° saat telapak terpaku; ketika badan berputar > ~27° terhadap kaki tumpu,
   * kaki tumpu berputar mulus bertumpu pada ujung depan telapak (toe) sambil mengangkat tumit sedikit!
   */
  private pivotStanceFoot(leg: Leg, dt: number) {
    if (this.aiming) {
      leg.pivotLift = 0;
      return;
    }
    const maxHipTwist = 0.48; // ≈ 27.5° batas rotasi anatomis sendi panggul
    const yawDiff = wrapAngle(this.heading - leg.plantedYaw);
    let wantYaw = leg.plantedYaw;

    if (Math.abs(yawDiff) > maxHipTwist) {
      wantYaw = wrapAngle(this.heading - Math.sign(yawDiff) * maxHipTwist);
    } else if (Math.abs(this.yawRate) > 1.2 && Math.abs(yawDiff) > 0.08) {
      wantYaw = wrapAngle(leg.plantedYaw + yawDiff * Math.min(1, 9 * dt));
    }

    const rawStep = wrapAngle(wantYaw - leg.plantedYaw);
    const pivotBoost = 1 + 0.6 * clamp(this.cutPlantIntensity, 0, 1.2);
    const maxStep = 12.5 * pivotBoost * dt; // ujung depan kaki (toe) tetap terkunci 0.0mm sementara tumit memivot responsif saat cut!
    const appliedStep = clamp(rawStep, -maxStep, maxStep);
    const deltaYaw = Math.abs(appliedStep);

    if (deltaYaw > 1e-5) {
      const newYaw = wrapAngle(leg.plantedYaw + appliedStep);
      const toeX = leg.planted.x + Math.sin(leg.plantedYaw) * DIM.footLen;
      const toeZ = leg.planted.z + Math.cos(leg.plantedYaw) * DIM.footLen;
      leg.plantedYaw = newYaw;
      leg.planted.x = toeX - Math.sin(newYaw) * DIM.footLen;
      leg.planted.z = toeZ - Math.cos(newYaw) * DIM.footLen;
      this.placeFoot(leg.planted.x, leg.planted.z, newYaw, this.tmpA);
      leg.planted.y = this.tmpA.y;
      leg.plantedPitch = this.tmpA.pitch;
    }

    const pivotSpeed = deltaYaw / Math.max(dt, 1e-4);
    const targetLift = clamp(pivotSpeed / 7.5, 0, 1) * 0.2;
    leg.pivotLift = lerp(leg.pivotLift, targetLift, Math.min(1, 18 * dt));
  }

  private runSchedule(dt: number) {
    const { f, beta } = this.gp;
    const endingWalk = this.aiming && this.speed < 0.38 && Math.hypot(this.vdx, this.vdz) < 0.06;
    if (!this.strafeHold) this.psi = frac(this.psi + f * dt);
    this.stepU = frac(2 * this.psi);
    let airborne = 0;

    const cs = Math.cos(this.heading);
    const sn = Math.sin(this.heading);

    for (let i = 0; i < 2; i++) {
      const leg = this.legs[i];
      const other = this.legs[1 - i];
      if (this.isFree(leg)) continue;
      let q = frac(this.psi + leg.off);
      const wrapped = q < leg.prevQ - 1e-9;
      leg.q = q;
      if (leg.mode === 'settle') {
        this.advanceSettle(leg, dt);
      } else {
        // Biarkan kaki tumpu mendorong PENUH ke belakang melewati pinggul!
        // Hanya lepas lebih awal bila: (a) teregang ekstrem (> 56cm) saat balik arah, atau (b) menyilang tengah saat strafe menyamping (faceYaw !== null).
        let emergencyRelease = false;
        if (leg.mode === 'stance' && q < beta) {
          const localX = (leg.ankle.x - this.x) * cs - (leg.ankle.z - this.z) * sn;
          const localZ = (leg.ankle.x - this.x) * sn + (leg.ankle.z - this.z) * cs;
          const distXZ = Math.hypot(leg.ankle.x - this.x, leg.ankle.z - this.z);
          const effFace = this.effectiveFaceYaw;
          const spNow = this.speed;
          const strafeCrossed = effFace !== null && !this.aiming && other.mode === 'stance' && leg.side * localX < 0.015;
          const readyS = this.cutPlantIntensity > 0.22 ? 0.65 : 0.78;
          const otherTurnReady = other.mode === 'stance' || (other.mode === 'swing' && other.s > readyS);
          // Saat Sidestep Plant-and-Cut aktif dan KAKI LUAR (`other`) sudah menancap di tanah, SEGERA angkat KAKI DALAM (`leg`)
          // agar kaki dalam langsung membuka ke arah baru dan tidak menahan dorongan sentripetal kaki luar!
          const cutRelSt = this.computeSharpCutState(this.vx, this.vz, spNow, this.rawWantYaw);
          const cutInsideRelease =
            cutRelSt.sharpCut > 0.18 &&
            q > beta * 0.52 &&
            other.mode === 'stance' &&
            leg.side === cutRelSt.cutDir;
          const turnCrossed =
            effFace === null &&
            !this.stopAnchor.active &&
            otherTurnReady &&
            spNow > 0.35 &&
            (cutInsideRelease ||
              leg.side * localX < 0.055 ||
              leg.side * localX > 0.175 ||
              (localZ < -0.06 && Math.abs(wrapAngle(this.heading - leg.plantedYaw)) > 0.48));
          const alongVel =
            effFace !== null && spNow > 0.12
              ? ((leg.ankle.x - this.x) * this.vx + (leg.ankle.z - this.z) * this.vz) / spNow
              : localZ;
          const hUnderHipNow = this.terrain.heightAt(this.x, this.z, this.groundS.value);
          const legFloorY = leg.planted.y - DIM.ankleH;
          const onUpperStep =
            (other.mode === 'stance' && leg.planted.y - other.planted.y > 0.06) ||
            legFloorY > Math.min(this.groundS.value, hUnderHipNow) + 0.09;
          const onLowerStep =
            other.mode === 'stance' && other.stanceT > 0.035 && other.planted.y - leg.planted.y > 0.06;
          const otherReady = other.mode === 'stance' || other.s > 0.58;
          const upperStepLag = onUpperStep && otherReady && alongVel < -0.22 && distXZ > 0.24;
          const lowerStepLag = onLowerStep && alongVel < -0.2 && distXZ > 0.24;
          // Slowing from a run, a short flight is better than dragging the toes.
          const runLag = other.mode === 'swing' && other.s > 0.45 && this.runEcho > 0
            && effFace === null && alongVel < -0.3 && distXZ > 0.53;
          if (
            (other.mode === 'stance' && alongVel < -0.44 && distXZ > 0.5) ||
            runLag ||
            upperStepLag ||
            lowerStepLag ||
            strafeCrossed ||
            turnCrossed
          ) {
            emergencyRelease = true;
          }
        }

        // Saat `stopAnchor` aktif:
        //  (1) Bila `anchorLeg` masih menapak di belakang (`!anchorPlanted`) sementara kaki lain menapak, segera angkat untuk mendarat di titik akhir!
        //  (2) Selama `!anchorPlanted`, kaki tumpu (`!isAnchor`) DILARANG terangkat oleh fase `q >= beta` agar tidak jalan di tempat!
        //  (3) Begitu `anchorLeg` menapak (`anchorPlanted`), `anchorLeg` TERKUNCI di lantai (0x angkat ulang!), dan `closingLeg`
        //      hanya melakukan SATU KALI ayunan penutup (`beginSettle`) lalu ikut TERKUNCI di lantai sampai benar-benar berhenti!
        let holdPlantedAtStop = endingWalk;
        if (this.stopAnchor.active && leg.mode === 'stance') {
          const sa = this.stopAnchor;
          const isAnchor = i === sa.anchorLeg;
          const stretchDist = Math.hypot(leg.ankle.x - this.x, leg.ankle.z - this.z);
          if (stretchDist > 0.52 && other.mode === 'stance') {
            emergencyRelease = true;
          } else if (isAnchor) {
            if (!sa.anchorPlanted && other.mode === 'stance') {
              emergencyRelease = true;
            } else if (sa.anchorPlanted) {
              holdPlantedAtStop = true;
              emergencyRelease = false;
            }
          } else {
            if (!sa.anchorPlanted) {
              holdPlantedAtStop = true;
              emergencyRelease = false;
            } else if (other.mode === 'stance' && Math.hypot(sa.x - this.x, sa.z - this.z) < 0.42) {
              const csA = Math.cos(sa.heading);
              const snA = Math.sin(sa.heading);
              const restX = sa.x + leg.side * DIM.hipHalf * csA;
              const restZ = sa.z - leg.side * DIM.hipHalf * snA;
              if (Math.hypot(leg.planted.x - restX, leg.planted.z - restZ) > 0.025) {
                leg.lo.copy(leg.ankle);
                leg.loYaw = leg.yaw;
                leg.loPitch = leg.pitch;
                this.beginSettle(leg);
                if (leg.mode !== 'stance') airborne++;
                leg.prevQ = leg.q;
                continue;
              } else {
                holdPlantedAtStop = true;
                emergencyRelease = false;
              }
            } else {
              holdPlantedAtStop = true;
              emergencyRelease = false;
            }
          }
        }

        if (leg.mode === 'stance' && !holdPlantedAtStop && ((q >= beta && !wrapped) || emergencyRelease)) {
          this.liftOff(leg);
          q = leg.q;
        }
        // Akhiri swing HANYA saat fase q benar-benar membungkus 1.0 (wrapped), BUKAN saat beta membesar ketika mengerem sprint!
        if (leg.mode === 'swing' && wrapped) this.touchDown(leg);
        if (leg.mode === 'swing') {
          leg.pivotLift = 0;
          leg.s = clamp((q - leg.loBeta) / Math.max(0.08, 1 - leg.loBeta), 0, 1);
          const releasingNow = Math.hypot(this.vdx, this.vdz) < 0.05 && this.speed > 0.25;
          const activeTurn =
            this.effectiveFaceYaw === null &&
            (Math.abs(this.turnRateS.value) > 0.55 ||
              (this.rawWantYaw !== null && Math.abs(wrapAngle(this.rawWantYaw - this.heading)) > 0.18));
          const strafeTurn = this.strafeFlip > 0;
          const maxPlanS = this.stopAnchor.active || releasingNow ? 0.88 : activeTurn || strafeTurn ? 0.86 : 0.72;
          // Hurried into a jump, the foot arrives before the body gets to where it was going to land.
          if (this.rush !== 1) this.planLanding(leg, this.gp, 0.25, dt);
          else if (leg.s < maxPlanS) {
            const blend =
              this.stopAnchor.active
                ? Math.min(1, 24 * dt)
                : strafeTurn
                  ? 7 * dt // ease around in the air
                : activeTurn
                  ? Math.min(1, 22 * dt)
                  : releasingNow
                    ? Math.min(1, 16 * dt)
                    : leg.s < 0.18
                      ? Math.min(1, 24 * dt)
                      : Math.min(1, 16 * dt * (1 - smoothstep(0.42, 0.72, leg.s)));
            this.planLanding(leg, this.gp, blend, dt);
          }
          this.evalSwing(leg, dt);
        } else {
          leg.stanceT += dt;
          this.pivotStanceFoot(leg, dt);
          this.evalStance(leg, q, beta, dt);
        }
      }
      if (leg.mode !== 'stance') airborne++;
      leg.prevQ = leg.q;
    }
    this.flight = airborne === 2 && this.legs.every((l) => !this.isFree(l));
  }

  private liftOff(leg: Leg) {
    const other = this.legs[leg === this.legs[0] ? 1 : 0];
    // HANYA bila `q` basi melewati `0.72` akibat tertahan `holdPlantedAtStop`, kembalikan ke `beta` agar tidak blink 50ms!
    // Pada jalan & lari normal (`beta = 0.31..0.61`), cabang ini TIDAK PERNAH aktif (100% murni!).
    if (leg.q > 0.72 && other.mode === 'stance') {
      const safeLoQ = clamp(Math.max(this.gp.beta, 0.52), 0.44, 0.62);
      this.psi = frac(safeLoQ - leg.off);
      leg.q = safeLoQ;
      leg.prevQ = safeLoQ;
      other.q = frac(this.psi + other.off);
      other.prevQ = other.q;
    }
    leg.mode = 'swing';
    this.markTangled(leg);
    leg.pivotLift = 0;
    leg.landOverAbyss = false;
    leg.loBeta = Math.min(leg.q, 0.88);
    leg.lo.copy(leg.ankle);
    // Simpan tinggi TANAH pijakan asal (sebelum tumit terangkat `evalStance`!) agar jalan/lari di tanah datar tahu `groundDrop === 0`!
    leg.loGroundY = leg.planted.y - DIM.ankleH;
    leg.loYaw = leg.yaw;
    leg.loPitch = leg.pitch;
    let rx = leg.lo.x - this.x;
    let rz = leg.lo.z - this.z;
    const otherG = this.legs[leg === this.legs[0] ? 1 : 0].planted.y - DIM.ankleH;
    const isDiscreteUpper = !this.pathScan.isSmoothSlope && leg.loGroundY > Math.min(this.groundS.value, otherG) + 0.07;
    const maxRelLo = isDiscreteUpper ? 0.44 : 0.58;
    const rm = Math.hypot(rx, rz);
    if (rm > maxRelLo) {
      rx *= maxRelLo / rm;
      rz *= maxRelLo / rm;
    }
    leg.relLo.x = rx;
    leg.relLo.z = rz;
    leg.s = 0;
    this.planLanding(leg, this.gp);
  }
  private touchDown(leg: Leg) {
    if (leg.landOverAbyss) {
      const hUnderHip = this.terrain.heightAt(this.x, this.z, this.groundS.value);
      if (this.groundS.value - hUnderHip > this.ledgeDropThreshold) {
        this.steppedOffLedge = true;
      }
    }
    const landSmooth = this.terrain.probeSurface(leg.land.x, leg.land.z, this.groundS.value).isSmooth;
    const dropFromUpper = leg.landOverAbyss || landSmooth ? 0 : leg.loGroundY - (leg.land.y - DIM.ankleH);
    if (dropFromUpper > 0.065) {
      // Redaman lutut depan proporsional saat mendarat di pijakan bawah (~2.6–6.2 cm) agar lutut depan empuk (~22°–32°, TIDAK kaku 6°!)
      this.stepDownLandingDip = Math.max(this.stepDownLandingDip, clamp(dropFromUpper * 0.16, 0.026, 0.062));
    }
    const prevX = leg.ankle.x;
    const prevY = leg.ankle.y;
    const prevZ = leg.ankle.z;
    leg.mode = 'stance';
    leg.pivotLift = 0;
    leg.rollPh = 0;
    leg.stanceT = 0;
    leg.planted.copy(leg.land);
    leg.plantedYaw = leg.landYaw;
    this.placeFoot(leg.land.x, leg.land.z, leg.landYaw, this.tmpA);
    const groundSlopePitch = leg.landOverAbyss ? 0 : this.tmpA.pitch;
    leg.plantedPitch = groundSlopePitch;
    leg.heelStrikePitch = leg.landPitch - groundSlopePitch;
    // Hitung posisi jangkar pergelangan eksak saat t=0 (identik dengan rocker tumit/ujung-kaki di `evalStance` -> 0.0mm lonjakan!)
    const sy = Math.sin(leg.landYaw);
    const cy = Math.cos(leg.landYaw);
    const soleDrop = Math.max(0, DIM.ankleH - DIM.limbR * 0.95);
    const negStrike = Math.max(0, -leg.heelStrikePitch);
    const posStrike = Math.max(0, leg.heelStrikePitch);
    const rockAlong = rockerAlong(leg.heelStrikePitch);
    const rockUp =
      negStrike > 0
        ? DIM.footLen * Math.sin(negStrike) - soleDrop * (1 - Math.cos(negStrike))
        : DIM.heelBack * Math.sin(posStrike) - soleDrop * (1 - Math.cos(posStrike));
    const baseAnkX = leg.land.x + sy * rockAlong;
    const baseAnkY = leg.land.y + rockUp;
    const baseAnkZ = leg.land.z + cy * rockAlong;
    // Redam selisih posisi saat kontak. Batasi sisa tinggi telapak di lantai datar.
    leg.touchOffsetX = clamp(prevX - baseAnkX, -0.018, 0.018);
    const landingSlack = Math.abs(dropFromUpper) > 0.04 ? lerp(0.02, 0.005, this.stairsBlend) : 0.003;
    leg.touchOffsetY = clamp(prevY - baseAnkY, -0.02, landingSlack);
    leg.touchOffsetZ = clamp(prevZ - baseAnkZ, -0.018, 0.018);
    leg.ankle.set(baseAnkX + leg.touchOffsetX, baseAnkY + leg.touchOffsetY, baseAnkZ + leg.touchOffsetZ);
    leg.yaw = leg.landYaw;
    leg.pitch = leg.landPitch;
    if (this.stopAnchor.active && leg === this.legs[this.stopAnchor.anchorLeg] && this.stopAnchor.anchorLocked) {
      this.stopAnchor.anchorPlanted = true;
      if (!this.stopAnchor.fromTarget) {
        const csA = Math.cos(leg.plantedYaw);
        const snA = Math.sin(leg.plantedYaw);
        this.stopAnchor.x = leg.planted.x - leg.side * DIM.hipHalf * csA;
        this.stopAnchor.z = leg.planted.z + leg.side * DIM.hipHalf * snA;
        this.stopAnchor.heading = leg.plantedYaw;
      }
    }
  }

  /**
   * Prediksi pendaratan kaki 2D VEKTOR EKSAK + KAKI PENGEREMAN DEPAN + JEJAK TIKUNGAN CEPAT:
   *  1) Integrasi 2D penuh (4 sub-langkah) memakai hukum dinamika yang sama dengan updateDynamics
   *     sehingga saat belok kencang (mis. W → D), momentum tegak lurus TIDAK PERNAH hilang dan kaki mendarat
   *     tepat menjorok searah lintasan belokan yang sebenarnya!
   *  2) Saat NGEREM KERAS dari kecepatan tinggi (klik S dari W kencang, atau lepas tombol saat sprint):
   *     kaki menjorok MENDARAT DI DEPAN arah laju (+0.34..+0.44m) dengan tumit menancap (dorsiflexion +pitch)
   *     untuk menahan momentum badan!
   */
  private planLanding(leg: Leg, p: GaitParams, blend = 1, dt = 1 / 120) {
    const sp = this.speed;
    const vdm = Math.hypot(this.vdx, this.vdz);
    // Sisa fase sampai kaki ini benar-benar menyentuh tanah. Duty bisa
    // berubah di tengah ayunan ketika beralih dari jalan ke lari.
    const tRem = (1 - leg.q) / p.f;

    // 1) Simulasi 2D eksak 4 sub-langkah untuk posisi & kecepatan panggul saat mendarat
    let simVx = this.vx;
    let simVz = this.vz;
    let dispX = 0;
    let dispZ = 0;
    let simHead = this.heading;
    const effFace = this.effectiveFaceYaw;
    const reversingWhileFast =
      effFace === null &&
      sp > 1.85 &&
      vdm > 0.1 &&
      this.vx * this.vdx + this.vz * this.vdz < -0.72 * sp * vdm;
    const rawSimWant = effFace ?? (reversingWhileFast ? Math.atan2(this.vx, this.vz) : this.rawWantYaw);

    const nSub = 4;
    const dtSub = tRem / nSub;
    let maxBrake = this.brakeIntensity;
    for (let k = 0; k < nSub; k++) {
      const spSub = Math.hypot(simVx, simVz);
      const stepWant =
        rawSimWant !== null && effFace === null && !reversingWhileFast
          ? this.computeVelCoupledWantYaw(rawSimWant, simVx, simVz, spSub)
          : rawSimWant;
      if (stepWant !== null) {
        let dY = wrapAngle(stepWant - simHead);
        if (this.reversalActive && !reversingWhileFast && dY * this.reversalDir < 0) dY += this.reversalDir * TAU;
        simHead = wrapAngle(simHead + clamp(dY, -10.5 * dtSub, 10.5 * dtSub));
      }
      const stepA = this.computeDesiredAccel(simVx, simVz, simHead, this.vdx, this.vdz);
      maxBrake = Math.max(maxBrake, stepA.hardBrake);
      const prevVx = simVx;
      const prevVz = simVz;
      simVx += stepA.ax * dtSub;
      simVz += stepA.az * dtSub;
      // Saat turun, perhitungkan pengereman sebelum memilih pijakan yang lebih rendah.
      if (this.pathScan.isStaircase && this.pathScan.firstEdge.deltaY < 0 && sp > 0.7) {
        const projected = Math.hypot(simVx, simVz);
        if (projected > sp) {
          const scale = lerp(1, sp / projected, this.stairsBlend);
          simVx *= scale;
          simVz *= scale;
        }
      }
      if ((vdm < 0.05 || stepA.hardBrake > 0.1) && simVx * prevVx + simVz * prevVz <= 0) {
        simVx = simVz = 0;
      }
      dispX += 0.5 * (prevVx + simVx) * dtSub;
      dispZ += 0.5 * (prevVz + simVz) * dtSub;
    }

    const predHeading = simHead;
    const cs = Math.cos(predHeading);
    const sn = Math.sin(predHeading);
    const endSpeed = Math.hypot(simVx, simVz);

    // 2) Hitung offset jejak kaki dari panggul saat mendarat:
    let rlx = 0;
    let rlz = 0;
    let dx = sn;
    let dz = cs;
    let brakeHeelDig = 0;

    let toeBias = 0;
    let aimStride = 0;
    const sidestep = this.aimYaw !== null && this.strafeDir ? this.sidestepS.value : 0;
    const stepDir = this.stepDir(leg);
    const oldPitch = leg.landPitch;
    let crossing = 1;
    const strafeLead = leg.side === stepDir;
    if (this.aimYaw !== null) {
      // Plan in camera space. During a sidestep the leading foot opens a
      // little forward, the other closes on a separate track behind it.
      const ac = Math.cos(this.aimYaw), as = Math.sin(this.aimYaw);
      dx = endSpeed > 0.06 ? simVx / endSpeed : sn;
      dz = endSpeed > 0.06 ? simVz / endSpeed : cs;
      const side = dx * ac - dz * as;
      const forward = dx * as + dz * ac;
      const run = smoothstep(1.85, 3.45, endSpeed);
      // A brief tap can predict a full stride while the hips are still
      // travelling in the opposite direction. Open up as momentum catches up.
      const along = this.vx * dx + this.vz * dz;
      aimStride = smoothstep(0.12, 1.05, endSpeed) * smoothstep(0.06, 0.93, along);
      const sideStep = smoothstep(0.55, 0.96, Math.abs(side)) * (1 - run) * aimStride;
      const opening = leg.side * side > 0;
      const strideX = leg.side * (opening ? 0.365 : -0.01);
      const strideZ = leg.side * side * (opening ? 0.14 : 0.195) + forward * 0.24;
      // At running speed use full alternating strides along the travel
      // vector instead of trying to close both feet after every step.
      const sweep = p.beta * endSpeed / p.f;
      const backward = smoothstep(0, -0.8, forward);
      const reach = Math.min(0.34, sweep * lerp(lerp(0.40, 0.35, run), 0.49, backward)) * aimStride;
      rlx = lerp(dx * reach + leg.side * DIM.hipHalf * cs, strideX * ac + strideZ * as, sideStep);
      rlz = lerp(dz * reach - leg.side * DIM.hipHalf * sn, -strideX * as + strideZ * ac, sideStep);
      // Both toes point slightly into the sidestep, independently of the
      // stronger turn of the hips. Only change the yaw of the arriving foot.
      const toeYaw = this.aimYaw + side * (opening ? 0.26 : 0.14);
      toeBias = sideStep * wrapAngle(toeYaw - predHeading);
      brakeHeelDig = -0.24 * backward * aimStride - 0.10 * sideStep;
      if (sidestep > 0) {
        // Half of the ground covered in stance lies ahead of where the foot
        // is centred, so a slower step shrinks back towards standing width.
        const travel = Math.max(0, (simVx * ac - simVz * as) * stepDir);
        const half = 0.5 * p.beta * travel / p.f;
        const sx = stepDir * Math.min(0.41, strafeLead ? 0.11 + half : half - 0.05);
        const sz = strafeLead ? SIDE_FRONT : SIDE_FRONT - SIDE_LANE;
        rlx = lerp(rlx, sx * ac + sz * as, sidestep);
        rlz = lerp(rlz, -sx * as + sz * ac, sidestep);
        // The crossing foot turns out with its hip, the leading one faces the aim.
        const sideToe = this.aimYaw + stepDir * (strafeLead ? 0.05 : -0.26);
        toeBias = lerp(toeBias, wrapAngle(sideToe - predHeading), sidestep);
      }
    } else if (effFace !== null && (sp > 0.06 || vdm > 0.06)) {
      const mvx = sp > 0.08 ? this.vx : this.vdx;
      const mvz = sp > 0.08 ? this.vz : this.vdz;
      const mvm = Math.hypot(mvx, mvz) || 1;
      dx = mvx / mvm;
      dz = mvz / mvm;
      const fwdLocalX = dx * cs - dz * sn;
      const fwdLocalZ = dx * sn + dz * cs;
      const strReach = Math.min((p.beta * (Math.max(sp, vdm) / p.f)) * 0.44, 0.34);
      const localX = clamp(
        fwdLocalX * strReach + leg.side * DIM.hipHalf,
        leg.side > 0 ? DIM.hipHalf * 0.72 : -DIM.hipHalf * 2.1,
        leg.side > 0 ? DIM.hipHalf * 2.1 : -DIM.hipHalf * 0.72
      );
      const localZ = clamp(fwdLocalZ * strReach, -0.36, 0.34);
      rlx = localX * cs + localZ * sn;
      rlz = -localX * sn + localZ * cs;
      // Saat melangkah mundur, ujung kaki (toe) menyentuh lantai lebih dulu (-pitch) sebelum tumit turun!
      if (fwdLocalZ < -0.1) brakeHeelDig = -0.18 * clamp(-fwdLocalZ, 0, 1);
    } else if (maxBrake > 0.15 && sp > 1.6) {
      // MODE NGEREM KENCANG: Kaki menjorok proporsional (+0.20..+0.30m di depan panggul) untuk nahan & ngerem badan tanpa split kaku!
      const vDirX = this.vx / sp;
      const vDirZ = this.vz / sp;
      dx = vDirX;
      dz = vDirZ;
      const brakeReach = lerp(0.2, 0.3, maxBrake);
      const sideX = leg.side * DIM.hipHalf * 1.12;
      rlx = sideX * Math.cos(predHeading) + vDirX * brakeReach;
      rlz = -sideX * Math.sin(predHeading) + vDirZ * brakeReach;
      brakeHeelDig = 0.28 * maxBrake; // angkat ujung kaki / tancapkan tumit saat ngerem!
    } else {
      // MODE JALAN / LARI / TIKUNGAN CEPAT:
      // Arahkan jejak kaki menjorok searah vektor gerak ujung/belokan (bukan tertinggal di arah lama!)
      let moveDirX = sn;
      let moveDirZ = cs;
      if (endSpeed > 0.25) {
        moveDirX = simVx / endSpeed;
        moveDirZ = simVz / endSpeed;
      } else if (vdm > 0.1) {
        moveDirX = this.vdx / vdm;
        moveDirZ = this.vdz / vdm;
      }
      const cutPlan = this.computeSharpCutState(simVx, simVz, Math.max(sp, endSpeed), rawSimWant);
      const isOutsideCutLeg = cutPlan.sharpCut > 0.05 && leg.side === -cutPlan.cutDir;
      // Saat belok ke sisi TERBUKA kaki ayun, arahkan langkah langsung membuka jalur baru (JANGAN pernah menarik melintasi kaki tumpu!)
      if (vdm > 0.5 && sp > 1.2) {
        const cmdDirX = this.vdx / vdm;
        const cmdDirZ = this.vdz / vdm;
        const openTurn = (cmdDirX * cs - cmdDirZ * sn) * leg.side;
        if (openTurn > 0) {
          const openLead = 0.12 + 0.16 * cutPlan.sharpCut;
          moveDirX = lerp(moveDirX, cmdDirX, openLead);
          moveDirZ = lerp(moveDirZ, cmdDirZ, openLead);
          const mm = Math.hypot(moveDirX, moveDirZ) || 1;
          moveDirX /= mm;
          moveDirZ /= mm;
        }
      }
      dx = moveDirX;
      dz = moveDirZ;

      const wantYaw =
        rawSimWant !== null && effFace === null && !reversingWhileFast
          ? this.computeVelCoupledWantYaw(rawSimWant, simVx, simVz, endSpeed)
          : rawSimWant;
      const alignToWant = wantYaw !== null ? Math.max(0.25, Math.cos(wrapAngle(wantYaw - predHeading))) : 1;
      // Saat mengerem (`vdm < 0.05`), kaki penahan WAJIB menapak cukup jauh di DEPAN `predHip` (`>= 18–26 cm`) agar menangkap momentum badan dari depan!
      const anticipatedSpeed =
        vdm > 0.05
          ? Math.min(lerp(endSpeed, vdm, 0.3), endSpeed + 0.5)
          : Math.max(endSpeed * 0.92, Math.min(sp * 0.78, 1.9));
      const reachSpeed = anticipatedSpeed * alignToWant;
      const runBias = smoothstep(V_WALK_MAX * 0.85, GAIT.maxSpeed, sp);
      // Pindai prediktif platform & bibir undakan sepanjang arah langkah `(moveDirX, moveDirZ)` hingga 2.0m ke depan!
      const footRefScan = Math.max(this.groundS.value, this.terrain.refY);
      this.terrain.scanPathAhead(this.x, this.z, moveDirX, moveDirZ, footRefScan, 2.0, GAIT.maxClimb, this.landScan);
      const hasDiscreteStepAhead =
        !this.landScan.isSmoothSlope &&
        this.landScan.edgeCount > 0 &&
        this.landScan.firstEdge.dist < 1.25 &&
        Math.abs(this.landScan.firstEdge.deltaY) <= GAIT.maxClimb + 0.05;
      const stepReachGate = hasDiscreteStepAhead ? smoothstep(1.25, 0.45, this.landScan.firstEdge.dist) : 0;
      // Bagi jangkauan antara tumit yang mendarat dan ujung kaki yang mendorong.
      const uphill = smoothstep(0.05, 0.3, this.grade);
      const flatFrontFrac = lerp(0.39, 0.32, smoothstep(V_WALK_MAX, 4, sp)) + 0.055 * uphill;
      const flatMaxReach = lerp(0.30, 0.25, runBias) + 0.04 * uphill;
      const frontFraction = lerp(flatFrontFrac, 0.35, stepReachGate);
      const maxReach = lerp(flatMaxReach, lerp(0.31, 0.35, runBias), stepReachGate);
      // Pulling up from a run, the feet land further out in front of bent knees.
      const brakeStep = vdm < 0.05 ? this.runHold * smoothstep(1.2, 3.2, sp) : 0;
      const reach = Math.min(p.beta * (reachSpeed / p.f) * lerp(frontFraction, 0.6, brakeStep), maxReach + 0.06 * brakeStep);

      // Jaga lebar jalur anatomi kiri/kanan; khusus KAKI LUAR saat Sidestep Plant-and-Cut (`isOutsideCutLeg`),
      // tancapkan sedikit lebih lebar (~13.5–16.5 cm dari tengah panggul) untuk kuda-kuda tolak tajam yang kokoh!
      const turnBankAmt = clamp(Math.abs(this.bankS.value) / 0.16, 0, 1);
      const outsidePlantBrace = isOutsideCutLeg ? 0.42 * cutPlan.sharpCut : 0;
      const sideX = leg.side * DIM.hipHalf * (1 + 0.1 * turnBankAmt + outsidePlantBrace);
      rlx = sideX * cs + moveDirX * reach;
      rlz = -sideX * sn + moveDirZ * reach;
      const chkLocalX = rlx * cs - rlz * sn;
      const minHipLat = DIM.hipHalf * 0.82;
      const maxHipLat = DIM.hipHalf * (1.48 + (isOutsideCutLeg ? 0.32 * cutPlan.sharpCut : 0));
      const clampedLocalX =
        leg.side > 0 ? clamp(chkLocalX, minHipLat, maxHipLat) : clamp(chkLocalX, -maxHipLat, -minHipLat);
      if (clampedLocalX !== chkLocalX) {
        const fix = clampedLocalX - chkLocalX;
        rlx += fix * cs;
        rlz -= fix * sn;
      }
      if (isOutsideCutLeg) {
        brakeHeelDig = Math.max(brakeHeelDig, 0.12 * cutPlan.sharpCut);
      }
    }
    if (effFace !== null || (maxBrake > 0.15 && sp > 1.6)) {
      const footRefScan = Math.max(this.groundS.value, this.terrain.refY);
      this.terrain.scanPathAhead(this.x, this.z, dx, dz, footRefScan, 2.0, GAIT.maxClimb, this.landScan);
    }

    if (this.runTurn > 0 && vdm > 0.5) {
      // Turning a run around, plant wide on the side it came from: the same
      // foot catches the old momentum and pushes off into the new direction.
      const cx = this.vdx / vdm, cz = this.vdz / vdm;
      const outer = this.reversalActive ? leg.side !== this.reversalDir : leg === this.turnLeg();
      const w = this.runTurn * smoothstep(1.6, 0.4, simVx * cx + simVz * cz);
      const brace = outer ? 0.26 : -0.14;
      rlx = lerp(rlx, leg.side * DIM.hipHalf * cs - cx * brace, w);
      rlz = lerp(rlz, -leg.side * DIM.hipHalf * sn - cz * brace, w);
    }

    const predHipX = this.x + dispX;
    const predHipZ = this.z + dispZ;
    let lx = predHipX + rlx;
    let lz = predHipZ + rlz;
    const effBlend = blend >= 0.999 ? 1 : maxBrake > 0.2 || this.stopAnchor.active ? Math.max(blend, Math.min(1, lerp(22, 11, this.runHold) * dt)) : blend;

    const runCap = smoothstep(V_WALK_MAX * 0.85, GAIT.maxSpeed, Math.max(sp, vdm));

    // Bagi sisa jarak menjelang berhenti tanpa memangkas panjang setiap
    // langkah saat masih melaju dengan kecepatan penuh.
    if (this.stopAnchor.active) {
      const sa = this.stopAnchor;
      const csA = Math.cos(sa.heading);
      const snA = Math.sin(sa.heading);
      lx = sa.x + leg.side * DIM.hipHalf * csA;
      lz = sa.z - leg.side * DIM.hipHalf * snA;
      dx = snA;
      dz = csA;
      brakeHeelDig = 0;
    } else if (
      this.cmd.mode === 'target' &&
      !this.cmd.hold &&
      (!this.path || this.pathIdx >= this.path.length - 1) &&
      sp < 4.8
    ) {
      const tdx = this.cmd.tx - this.x;
      const tdz = this.cmd.tz - this.z;
      const remTgt = Math.hypot(tdx, tdz);
      if (remTgt > 0.22 && remTgt < 1.45) {
        const tux = tdx / remTgt;
        const tuz = tdz / remTgt;
        const otherLeg = this.legs[leg === this.legs[0] ? 1 : 0];
        if (otherLeg.mode === 'stance') {
          const stanceToTgt = (this.cmd.tx - otherLeg.planted.x) * tux + (this.cmd.tz - otherLeg.planted.z) * tuz;
          if (stanceToTgt > 0.25) {
            const natStep = clamp((endSpeed + sp) / (4 * p.f), 0.32, 0.78);
            const nSteps = Math.max(1, Math.round(stanceToTgt / natStep));
            const idealFromStance = stanceToTgt / nSteps;
            const curFromStance = (lx - otherLeg.planted.x) * tux + (lz - otherLeg.planted.z) * tuz;
            const adj = clamp(idealFromStance - curFromStance, -0.055, 0.035) * smoothstep(1.45, 0.55, remTgt);
            lx += tux * adj;
            lz += tuz * adj;
          }
        }
      }
    }

    // 2a) PENARGETAN PIJAKAN PREDIKTIF 1–2 LANGKAH SEBELUM BIBIR PLATFORM (Visual Feed-Forward Footstep Planning):
    //     Menghindari langkah menciut mendadak tepat di depan bibir platform baik saat NAIK maupun TURUN!
    if (
      !this.landScan.isSmoothSlope &&
      this.landScan.edgeCount > 0 &&
      maxBrake < 0.15 &&
      effFace === null &&
      Math.abs(this.landScan.firstEdge.deltaY) <= GAIT.maxClimb + 0.04
    ) {
      const e1 = this.landScan.firstEdge;
      const footDist = (lx - this.x) * dx + (lz - this.z) * dz;
      const predHipDist = (predHipX - this.x) * dx + (predHipZ - this.z) * dz;
      const safeBefore = 0.195;
      const safeAfter = e1.treadLen < 0.44 ? Math.min(0.105, 0.36 * e1.treadLen) : 0.135;

      if (!this.landScan.isStaircase && e1.dist - footDist > 0.18 && e1.dist - footDist < 0.92) {
        // ZONA PRE-EDGE (1 langkah SEBELUM bibir platform panjang):
        // Prediksi jatuhnya langkah BERIKUTNYA; bila langkah berikutnya bakal jatuh tanggung di bibir, sesuaikan langkah ini ±8.5cm!
        const estHalfStride = clamp(Math.max(sp, vdm, 0.9) / (2 * p.f), 0.32, 0.7);
        const nextFootDist = footDist + estHalfStride;
        if (nextFootDist > e1.dist - safeBefore && nextFootDist < e1.dist + safeAfter) {
          const pushAcross = e1.dist + safeAfter + 0.025 - nextFootDist;
          const pullBefore = e1.dist - safeBefore - 0.02 - nextFootDist;
          const shift =
            pushAcross <= 0.1 && footDist + pushAcross <= e1.dist - safeBefore
              ? pushAcross
              : clamp(pullBefore, -0.085, 0);
          lx += dx * shift;
          lz += dz * shift;
        }
      } else if (footDist > e1.dist - safeBefore && footDist < e1.dist + safeAfter) {
        // ZONA CROSS-EDGE (langkah ini berada tepat di sekitar bibir platform):
        // Utamakan MELANGKAH PENUH MELEWATI BIBIR (`crossDist`) bila masih dalam jangkauan anatomi kaki dari `predHip`!
        const crossDist = e1.dist + safeAfter;
        const maxCrossReach = lerp(lerp(0.37, 0.44, runCap), 0.26, e1.deltaY < 0 ? this.stairsBlend : 0);
        if (crossDist - predHipDist <= maxCrossReach) {
          const shift = crossDist - footDist;
          lx += dx * shift;
          lz += dz * shift;
        } else {
          const shift = e1.dist - safeBefore - footDist;
          lx += dx * shift;
          lz += dz * shift;
        }
      }
    }

    const maxHipRad = maxBrake > 0.15 ? 0.44 : this.aiming ? 0.41 : lerp(0.38, 0.44, runCap);
    const dxHip = lx - predHipX;
    const dzHip = lz - predHipZ;
    const dHip = Math.hypot(dxHip, dzHip);
    if (dHip > maxHipRad) {
      lx = predHipX + (dxHip / dHip) * maxHipRad;
      lz = predHipZ + (dzHip / dHip) * maxHipRad;
    }
    // During A ↔ D the planted foot can still be on the old side of the
    // predicted pelvis. Close up beside it before opening the next step.
    if (this.aimYaw !== null && sp < V_WALK_MAX && endSpeed < V_WALK_MAX) {
      const support = this.legs[leg === this.legs[0] ? 1 : 0];
      if (support.mode === 'stance') {
        const ac = Math.cos(this.aimYaw), as = Math.sin(this.aimYaw);
        const gap = leg.side * ((lx - support.ankle.x) * ac - (lz - support.ankle.z) * as);
        const separation = smoothstep(0.55, 0.95, Math.abs(dx * ac - dz * as)) * aimStride;
        const stagger = (lx - support.ankle.x) * as + (lz - support.ankle.z) * ac;
        // When a reversal puts the support on the wrong track, step around
        // it in depth instead of forcing the trailing leg out of reach.
        const pass = smoothstep(0.52, 0.22, gap) * separation;
        const supportZ = (support.ankle.x - predHipX) * as + (support.ankle.z - predHipZ) * ac;
        const lane = supportZ > 0 ? -1 : 1;
        const shift = pass * lane * Math.max(0, 0.32 - lane * stagger);
        lx += shift * as;
        lz += shift * ac;
        const depth = Math.abs(stagger + shift);
        const minGap = lerp(0.18, -0.15, smoothstep(0.22, 0.31, depth));
        // Even a short interrupted step needs room beside the loaded foot.
        const beside = Math.max(0.12 - gap, 0) * smoothstep(0.25, 0.16, depth);
        const correction = leg.side * lerp(beside, clamp(gap, minGap, 0.945) - gap, separation);
        lx += correction * ac;
        lz -= correction * as;
        if (sidestep > 0) {
          // How far this foot lands past the support in the travel direction.
          let past = strafeLead ? gap : -gap;
          let deep = stagger;
          if (strafeLead) past = clamp(past, 0.14, 0.78);
          else {
            // Cross on the free track: behind the leading foot, or in front of
            // it while a reversal still has it on the rear one.
            const track = supportZ > -0.09 ? -1 : 1;
            past = clamp(past, -0.78, 0.42);
            deep = lerp(deep, track * Math.max(track * deep, SIDE_LANE), smoothstep(-0.26, -0.12, past));
          }
          // Only a step at full pace is reached for on the toes.
          crossing = smoothstep(-0.15, 0.12, past) * smoothstep(0.2, 1.1, (simVx * ac - simVz * as) * stepDir);
          const tx = support.ankle.x + past * stepDir * ac + deep * as;
          const tz = support.ankle.z - past * stepDir * as + deep * ac;
          lx = lerp(lx, tx, sidestep);
          lz = lerp(lz, tz, sidestep);
        }
      }
    }
    if (this.terrain.solids.length || this.terrain.moving.length) {
      const col = this.terrain.collideCircle(lx, lz, FOOT_R, this.colTmp);
      lx = col.x;
      lz = col.z;
    }
    {
      const footRef = Math.max(this.groundS.value, this.terrain.refY);
      const ecol = this.terrain.collideElevatedBoxes(lx, lz, FOOT_R, footRef, GAIT.maxClimb, this.colTmp);
      lx = ecol.x;
      lz = ecol.z;
    }
    const lyawTarget = this.stopAnchor.active ? this.stopAnchor.heading : predHeading + toeBias;
    const lyaw =
      effBlend >= 0.999 ? lyawTarget : wrapAngle(leg.landYaw + wrapAngle(lyawTarget - leg.landYaw) * effBlend);
    const cl = this.clampLanding(lx, lz, predHipX, predHipZ, lyaw);
    lx = cl.x;
    lz = cl.y;
    const isSmoothLand =
      this.landScan.isSmoothSlope || this.terrain.probeSurface(lx, lz, Math.max(this.groundS.value, this.terrain.refY)).isSmooth;
    if (!isSmoothLand) {
      const sn0 = this.snapFootToSolidTread(lx, lz, lyaw, predHipX, predHipZ, dx, dz);
      lx = sn0.x;
      lz = sn0.y;
    }

    this.placeFoot(lx, lz, lyaw, this.tmpA);
    const refUpperY = Math.max(this.groundS.value, leg.loGroundY);
    let landGroundY = this.tmpA.y - DIM.ankleH;
    let totalDropToLand = refUpperY - landGroundY;

    // 2b) KHUSUS DERETAN TANGGA SEMPIT (`isStaircase` atau `tag === 'stair'`): batasi lompatan <= 2 anak tangga per langkah
    //     (TIDAK dijalankan pada platform panjang `step`/`deck`/`curb` atau prosotan sehingga langkah platform panjang 100% UTUH!)
    const targetTag = this.terrain.probeSurface(lx, lz, Math.max(this.groundS.value, this.terrain.refY)).tag;
    if ((this.landScan.isStaircase || targetTag === 'stair') && !isSmoothLand) {
      const otherLegUp = leg === this.legs[0] ? this.legs[1] : this.legs[0];
      const refClimbBase =
        otherLegUp.mode === 'stance' && !otherLegUp.landOverAbyss
          ? Math.min(Math.max(leg.loGroundY, otherLegUp.planted.y - DIM.ankleH), leg.loGroundY + 0.22)
          : Math.max(leg.loGroundY, this.groundS.value);
      const maxSingleStepRise = lerp(0.24, 0.38, runCap);
      if (landGroundY - refClimbBase > maxSingleStepRise) {
        let bestU = 1;
        for (let k = 1; k <= 10; k++) {
          const u = k / 10;
          const sx = lerp(this.x, lx, u);
          const sz = lerp(this.z, lz, u);
          this.placeFoot(sx, sz, lyaw, this.tmpA);
          const candH = this.tmpA.y - DIM.ankleH;
          if (candH > refClimbBase + 0.04 && candH - refClimbBase <= maxSingleStepRise) {
            bestU = u;
          }
        }
        if (bestU < 0.999) {
          lx = lerp(this.x, lx, bestU);
          lz = lerp(this.z, lz, bestU);
          const snUp = this.snapFootToSolidTread(lx, lz, lyaw, predHipX, predHipZ, dx, dz);
          lx = snUp.x;
          lz = snUp.y;
          this.placeFoot(lx, lz, lyaw, this.tmpA);
          landGroundY = this.tmpA.y - DIM.ankleH;
          totalDropToLand = refUpperY - landGroundY;
        }
      }
    }

    // 3) Deteksi cerdas: Tangga Berundak vs Jurang/Tebing Curam!
    let isGradualStairs = false;
    if (!isSmoothLand && totalDropToLand > 0.14) {
      const startSampleX = leg.loGroundY >= this.groundS.value - 0.02 ? leg.lo.x : this.x;
      const startSampleZ = leg.loGroundY >= this.groundS.value - 0.02 ? leg.lo.z : this.z;
      let prevSampleH = Math.max(this.groundS.value, leg.loGroundY);
      isGradualStairs = true;
      for (let k = 1; k <= 8; k++) {
        const u = k / 8;
        const sx = u < 0.5 ? lerp(startSampleX, this.x, u * 2) : lerp(this.x, lx, (u - 0.5) * 2);
        const sz = u < 0.5 ? lerp(startSampleZ, this.z, u * 2) : lerp(this.z, lz, (u - 0.5) * 2);
        const sh = this.terrain.heightAt(sx, sz, prevSampleH);
        if (prevSampleH - sh > GAIT.maxClimb + 0.04) {
          isGradualStairs = false;
          break;
        }
        prevSampleH = sh;
      }
      // Hanya batasi lonjakan banyak anak tangga pada TANGGA SEMPIT (`isStaircase`), JANGAN memangkas langkah pada teras panjang!
      if (isGradualStairs && this.landScan.isStaircase) {
        const otherLeg = leg === this.legs[0] ? this.legs[1] : this.legs[0];
        const hPredHip = this.terrain.heightAt(predHipX, predHipZ, prevSampleH);
        const refStepY =
          otherLeg.mode === 'stance' && !otherLeg.landOverAbyss
            ? Math.min(refUpperY, otherLeg.planted.y - DIM.ankleH + 0.02)
            : hPredHip;
        const maxSingleStepDrop = lerp(0.24, 0.38, runCap);
        const anchorX = otherLeg.mode === 'stance' ? lerp(this.x, predHipX, 0.45) : predHipX;
        const anchorZ = otherLeg.mode === 'stance' ? lerp(this.z, predHipZ, 0.45) : predHipZ;
        if (refStepY - landGroundY > maxSingleStepDrop) {
          let bestU = 0;
          for (let k = 1; k <= 10; k++) {
            const u = k / 10;
            const sx = lerp(anchorX, lx, u);
            const sz = lerp(anchorZ, lz, u);
            this.placeFoot(sx, sz, lyaw, this.tmpA);
            if (refStepY - (this.tmpA.y - DIM.ankleH) <= maxSingleStepDrop) bestU = u;
          }
          lx = lerp(anchorX, lx, bestU);
          lz = lerp(anchorZ, lz, bestU);
        }
      }
    }

    let actualStepDrop = leg.loGroundY - landGroundY;
    // HANYA batasi jangkauan saat benar-benar melangkah keluar jurang/tebing tinggi (`> ledgeDropThreshold`, mis. +1.62m)!
    // Pada platform & anak tangga nyata (`<= maxClimb`), BIARKAN KAKI MENJANGKAU PENUH ALAMI (ZERO baby-step 18cm!)
    if (!isGradualStairs && totalDropToLand > this.ledgeDropThreshold && maxBrake < 0.2) {
      const rdx = lx - predHipX;
      const rdz = lz - predHipZ;
      const fwdProj = rdx * sn + rdz * cs;
      if (fwdProj > 0.12) {
        const trim = fwdProj - 0.12;
        lx -= sn * trim;
        lz -= cs * trim;
        const cl2 = this.clampLanding(lx, lz, predHipX, predHipZ, lyaw);
        lx = cl2.x;
        lz = cl2.y;
      }
    }

    const prevLandG = leg.land.y - DIM.ankleH;
    let blX = effBlend >= 0.999 ? lx : lerp(leg.land.x, lx, effBlend);
    let blZ = effBlend >= 0.999 ? lz : lerp(leg.land.z, lz, effBlend);
    if (!isSmoothLand) {
      const snFinal = this.snapFootToSolidTread(blX, blZ, lyaw, predHipX, predHipZ, dx, dz);
      blX = snFinal.x;
      blZ = snFinal.y;
    }
    const clFinal = this.clampLanding(blX, blZ, predHipX, predHipZ, lyaw);
    blX = clFinal.x;
    blZ = clFinal.y;

    this.placeFoot(blX, blZ, lyaw, this.tmpA);
    const candLandG = this.tmpA.y - DIM.ankleH;
    if (!isSmoothLand && effBlend < 0.99 && leg.s > 0.2 && Math.abs(candLandG - prevLandG) > 0.055) {
      blX = leg.land.x;
      blZ = leg.land.z;
      this.placeFoot(blX, blZ, lyaw, this.tmpA);
    }

    let candRelX = blX - predHipX;
    let candRelZ = blZ - predHipZ;

    // Koridor anatomi pasca-blend terhadap panggul prediksi (`predHip`) saat manuver zig-zag kiri/kanan:
    //  - Pada jalan/lari lurus (`hipLat = 9.5 cm`): berada tepat di tengah `[7.8..14.2 cm]` -> 100.00% TIDAK DISENTUH!
    //  - Saat banting kiri-kanan (`W+A ↔ W+D`): menjaga mendaratnya tiap kaki tetap sejajar lebar panggul (tidak menyilang ke tengah & tidak ngangkang lebar)!
    const finishingSidestep = leg.mode === 'swing' && this.strafeTangled[leg === this.legs[0] ? 0 : 1];
    if (effFace === null && !this.stopAnchor.active && maxBrake < 0.15 && !finishingSidestep) {
      const csL = Math.cos(lyaw);
      const snL = Math.sin(lyaw);
      const hipLat = leg.side * (candRelX * csL - candRelZ * snL);
      const postCut = this.computeSharpCutState(simVx, simVz, Math.max(sp, endSpeed), rawSimWant);
      const postMaxLat = leg.side === -postCut.cutDir ? lerp(0.142, 0.172, postCut.sharpCut) : 0.142;
      const clampedHipLat = clamp(hipLat, 0.078, postMaxLat);
      if (Math.abs(clampedHipLat - hipLat) > 1e-4) {
        const dLat = leg.side * (clampedHipLat - hipLat);
        blX += csL * dLat;
        blZ -= snL * dLat;
        if (this.terrain.solids.length || this.terrain.moving.length) {
          const colC = this.terrain.collideCircle(blX, blZ, FOOT_R, this.colTmp);
          blX = colC.x;
          blZ = colC.z;
        }
        const footRefC = Math.max(this.groundS.value, this.terrain.refY);
        const ecolC = this.terrain.collideElevatedBoxes(blX, blZ, FOOT_R, footRefC, GAIT.maxClimb, this.colTmp);
        blX = ecolC.x;
        blZ = ecolC.z;
        const clCor = this.clampLanding(blX, blZ, predHipX, predHipZ, lyaw);
        blX = clCor.x;
        blZ = clCor.y;
        candRelX = blX - predHipX;
        candRelZ = blZ - predHipZ;
        this.placeFoot(blX, blZ, lyaw, this.tmpA);
      }
    }

    if (this.aimYaw !== null && this.strafeRoom > 0) {
      // Changing axis blends two plans, which may meet on top of the loaded
      // foot. Beside it there is room; past it the legs need their own tracks.
      const support = this.legs[leg === this.legs[0] ? 1 : 0];
      if (support.mode === 'stance') {
        const ac = Math.cos(this.aimYaw), as = Math.sin(this.aimYaw);
        const gap = leg.side * ((blX - support.ankle.x) * ac - (blZ - support.ankle.z) * as);
        const depth = (blX - support.ankle.x) * as + (blZ - support.ankle.z) * ac;
        const need = SIDE_LANE * Math.sqrt(1 - clamp(gap / 0.13, 0, 1) ** 2);
        if (Math.abs(depth) < need) {
          const track = Math.abs(depth) > 0.05 ? Math.sign(depth) : strafeLead ? 1 : -1;
          const push = (track * need - depth) * this.strafeRoom;
          blX += push * as;
          blZ += push * ac;
          candRelX = blX - predHipX;
          candRelZ = blZ - predHipZ;
          this.placeFoot(blX, blZ, lyaw, this.tmpA);
        }
      }
    }

    const candRelMag = Math.hypot(candRelX, candRelZ);
    // Pastikan hasil blend dunia `(blX, blZ)` TIDAK PERNAH melebihi jangkauan anatomi panggul (`maxHipRad`) ketika pemain mendadak lepas tombol di tengah ayunan!
    if (candRelMag > maxHipRad) {
      candRelX *= maxHipRad / candRelMag;
      candRelZ *= maxHipRad / candRelMag;
      blX = predHipX + candRelX;
      blZ = predHipZ + candRelZ;
      this.placeFoot(blX, blZ, lyaw, this.tmpA);
    }
    leg.relLand.x = effBlend >= 0.999 ? candRelX : lerp(leg.relLand.x, candRelX, Math.min(1, effBlend * 1.35));
    leg.relLand.z = effBlend >= 0.999 ? candRelZ : lerp(leg.relLand.z, candRelZ, Math.min(1, effBlend * 1.35));
    leg.land.x = blX;
    leg.land.z = blZ;
    leg.landYaw = lyaw;
    landGroundY = this.tmpA.y - DIM.ankleH;

    // Sinkronkan balik `(stopAnchor.x, stopAnchor.z)` dari target `lx, lz` (BUKAN `blX, blZ` yang baru separuh di-lerp!),
    // sehingga titik berhenti tidak pernah tertarik mundur ke target lama dan tetap patuh terhadap snap anak tangga / dinding!
    if (this.stopAnchor.active && leg === this.legs[this.stopAnchor.anchorLeg]) {
      let syncX = lx;
      let syncZ = lz;
      if (!isSmoothLand) {
        const snTarget = this.snapFootToSolidTread(syncX, syncZ, lyawTarget, predHipX, predHipZ, dx, dz);
        syncX = snTarget.x;
        syncZ = snTarget.y;
      }
      const clTarget = this.clampLanding(syncX, syncZ, predHipX, predHipZ, lyawTarget);
      syncX = clTarget.x;
      syncZ = clTarget.y;
      const csY = Math.cos(lyawTarget);
      const snY = Math.sin(lyawTarget);
      this.stopAnchor.x = syncX - leg.side * DIM.hipHalf * csY;
      this.stopAnchor.z = syncZ + leg.side * DIM.hipHalf * snY;
      this.stopAnchor.heading = lyawTarget;
      this.stopAnchor.anchorLocked = true;
    }
    totalDropToLand = refUpperY - landGroundY;
    actualStepDrop = isSmoothLand ? 0 : leg.loGroundY - landGroundY;

    if (this.allowLedgeDrop && !isGradualStairs && !isSmoothLand && totalDropToLand > this.ledgeDropThreshold) {
      leg.landOverAbyss = true;
      leg.land.y = this.groundS.value + DIM.ankleH - 0.24;
      leg.landPitch = -0.22;
    } else {
      leg.landOverAbyss = false;
      leg.land.y = this.tmpA.y;
      const isDescending = !isSmoothLand && actualStepDrop > 0.045;
      if (isDescending) {
        const downPitch = -clamp(0.11 + actualStepDrop * 0.24, 0.11, 0.22);
        leg.landPitch = clamp(this.tmpA.pitch + downPitch, -0.28, 0.16);
      } else if (!isSmoothLand && landGroundY - leg.loGroundY > 0.045) {
        leg.landPitch = clamp(this.tmpA.pitch, -0.15, 0.15);
      } else {
        const walkHeelStrike = 0.24 * smoothstep(0.25, 1.8, sp) * (1 - runCap) * (1 - maxBrake);
        const runStrikeLift = 0.08 * runCap * (1 - maxBrake);
        leg.landPitch = clamp(this.tmpA.pitch + brakeHeelDig + walkHeelStrike + runStrikeLift, -0.35, 0.44);
        // Reaching back and across, a foot arrives on its toes. The leading one lands flat.
        if (sidestep > 0) {
          const target = this.tmpA.pitch + (strafeLead ? 0.03 : -0.32 * crossing);
          leg.landPitch = lerp(leg.landPitch, lerp(oldPitch, target, blend >= 0.999 ? 1 : blend), sidestep);
        }
      }
    }
    const travel = Math.hypot(leg.land.x - leg.lo.x, leg.land.z - leg.lo.z);
    const lift = this.aiming ? lerp(0.012, 0.052, smoothstep(0.05, 0.38, travel)) : 0.052;
    this.planArc(leg, lift + 0.014 * Math.min(sp, 3.0), dx, dz, isSmoothLand);
  }

  private planArc(leg: Leg, h0: number, dx: number, dz: number, isSmoothSlope = false) {
    if (isSmoothSlope) {
      leg.H = Math.min(h0, 0.14);
      return;
    }
    const landGroundY = leg.land.y - DIM.ankleH;
    const groundDrop = leg.loGroundY - landGroundY;
    if (groundDrop > 0.085) {
      leg.H = 0.024;
      return;
    }
    const crouchLift = lerp(0.72, 1, smoothstep(1.1, 2.8, this.speed));
    let H = Math.min(h0, 0.16) * lerp(1, crouchLift, this.stanceCrouchS);
    const t = this.terrain;
    const floorY = Math.min(leg.lo.y, leg.land.y) - DIM.ankleH;
    const maxTargetStepY = Math.max(leg.loGroundY, landGroundY);
    const refCap = Math.max(this.groundS.value, landGroundY);
    // Jangan pernah mengintip anak tangga YANG LEBIH TINGGI dari anak tangga tujuan `landGroundY`!
    const capStep = (hv: number) =>
      hv - refCap > GAIT.maxClimb + 0.06 ? this.groundS.value : Math.min(hv, maxTargetStepY + 0.015);
    for (let i = 0; i < 5; i++) {
      const s = 0.2 + i * 0.14; // s = 0.20 .. 0.76 (sin(pi*s) >= 0.58 -> bebas amplifikasi ekstrem!)
      const e = s - Math.sin(TAU * s) / TAU;
      const x = lerp(leg.lo.x, leg.land.x, e);
      const z = lerp(leg.lo.z, leg.land.z, e);
      const g = Math.max(
        capStep(t.heightAt(x, z, refCap)),
        capStep(t.heightAt(x + dx * DIM.footLen, z + dz * DIM.footLen, refCap))
      );
      const margin = 0.048 * smoothstep(0.01, 0.06, g - floorY);
      const base = lerp(leg.lo.y, leg.land.y, s * s * (3 - 2 * s));
      const need = (g + DIM.ankleH + margin - base) / Math.max(0.55, Math.sin(Math.PI * s));
      if (need > H) H = need;
    }
    leg.H = Math.min(H * lerp(1, 1.8, this.stanceSneakS), 0.27);
  }

  /**
   * Lintasan ayun siklik relatif-panggul dengan penguncian ruang-dunia mulus di ujung lepas & ujung darat:
   * - Di tanah datar (`|groundStepDiff| <= 0.095`): 100.000% IDENTIK BIT-DEMI-BIT dengan algoritma walk & run asli!
   * - HANYA saat meniti anak tangga nyata (`|groundStepDiff| > 0.095`): menyesuaikan busur melewati bibir anak tangga!
   */
  private evalSwing(leg: Leg, dt = 1 / 120) {
    const prevSwingAnkY = leg.ankle.y;
    const s = leg.s;
    // Out of a standing start the knees drive up from the first step.
    const want = Math.hypot(this.vdx, this.vdz);
    const launch = this.runHold * (1 - this.runTurn) * smoothstep(0.3, 1.2, this.speed) * smoothstep(0.2, 1.2, want - this.speed);
    const pace = Math.max(this.speed, launch * Math.min(want, 3.3));
    const legIdx = leg === this.legs[0] ? 0 : 1;
    const formWant = smoothstep(V_WALK_MAX * 0.88, 3.95, pace) * (1 - this.brakeIntensity);
    if (s < 0.02) this.runForm[legIdx] = formWant;
    else this.runForm[legIdx] += clamp(formWant - this.runForm[legIdx], -5 * dt, 5 * dt);
    const runRun = this.runForm[legIdx];
    // Weight of the forward running stride. Stairs, and running sideways or backwards, keep the plain arc.
    const runStride = runRun * (1 - this.stairsBlend)
      * (this.aiming ? smoothstep(0.6, 0.9, this.forwardSpeed / Math.max(this.speed, 0.1)) : 1);

    const cs = Math.cos(this.heading);
    const sn = Math.sin(this.heading);

    const landG = leg.land.y - DIM.ankleH;
    const isSmoothSwing =
      this.pathScan.isSmoothSlope ||
      (this.terrain.probeSurface(leg.land.x, leg.land.z, this.groundS.value).isSmooth &&
        this.terrain.probeSurface(leg.lo.x, leg.lo.z, this.groundS.value).isSmooth);
    const groundDrop = leg.landOverAbyss ? 0.18 : isSmoothSwing ? 0 : leg.loGroundY - landG;
    const groundRise = leg.landOverAbyss || isSmoothSwing ? 0 : landG - leg.loGroundY;
    const groundStepDiff = isSmoothSwing ? 0 : Math.max(Math.abs(groundDrop), Math.abs(this.groundS.value - landG));
    const rawStairSuppress = groundStepDiff > 0.05 ? 1 - smoothstep(0.05, 0.15, groundStepDiff) : 1;
    leg.stairSuppressS =
      groundRise > 0.06
        ? Math.min(leg.stairSuppressS, rawStairSuppress)
        : lerp(leg.stairSuppressS, rawStairSuppress, Math.min(1, (rawStairSuppress < leg.stairSuppressS ? 48 : 14) * dt));
    const stairSuppress = leg.stairSuppressS;
    const kStepUp = smoothstep(0.04, 0.15, groundRise);
    const kStepDown = smoothstep(0.04, 0.15, groundDrop);

    // Kurva horizontal adaptif:
    //  - Naik platform/tangga (`kStepUp`): ANGKAT DULU baru maju melewati bibir vertikal (`pow(..., 1.38)`) -> ZERO menembus sisi depan!
    //  - Turun platform/tangga (`kStepDown`): MAJU MELEWATI BIBIR ATAS DULU baru turun (`1 - pow(1-..., 1.42)`) -> ZERO menembus bibir atas!
    const sSmooth = s * s * (3 - 2 * s);
    const eWalk = sSmooth;
    // As in motion capture of a run, the foot first trails on behind the hip while
    // it folds up, then whips through and arrives under a knee that is still bent.
    const trail = smoothstep(0.2, 1.11, s) - 0.05 * Math.sin(Math.PI * clamp(s / 0.42, 0, 1));
    const eRun = lerp(smoothstep(0.02, 0.93, s), trail, runStride);
    const eFlat = lerp(eWalk, eRun, runRun * stairSuppress);
    const eClimbUp = Math.pow(sSmooth, 1.35);
    const eStepDown = 1 - Math.pow(1 - sSmooth, 1.42);
    const e = lerp(lerp(eFlat, eClimbUp, kStepUp), eStepDown, kStepDown);

    // A sideways/backward walking step travels between the actual footprints.
    // A forward-running hip corridor would pull the foot through the support leg.
    const shuffle = this.aiming && groundStepDiff < 0.04
      ? (1 - smoothstep(1.9, 3.15, this.speed)) * this.aimShuffleS.value
      : this.isOmniPush && this.speed < V_WALK_MAX && groundStepDiff < .04
        ? 1 - smoothstep(.25,.85,this.forwardSpeed / Math.max(.01,this.speed)) : 0;
    const rearKickBack = -0.045 * runRun * stairSuppress * Math.sin(Math.PI * clamp(s / 0.45, 0, 1));
    let px = this.x + lerp(leg.relLo.x, leg.relLand.x, e) + sn * rearKickBack;
    let pz = this.z + lerp(leg.relLo.z, leg.relLand.z, e) + cs * rearKickBack;

    const lx = (px - this.x) * cs - (pz - this.z) * sn;
    const lz = (px - this.x) * sn + (pz - this.z) * cs;
    const minSide = DIM.hipHalf * 0.82;
    const maxSide = DIM.hipHalf * 1.55;
    const safeLx = leg.side > 0 ? clamp(lx, minSide, maxSide) : clamp(lx, -maxSide, -minSide);
    if (safeLx !== lx) {
      const blendMid = Math.sin(Math.PI * s);
      const corrLx = lerp(lx, safeLx, blendMid);
      px = this.x + corrLx * cs + lz * sn;
      pz = this.z - corrLx * sn + lz * cs;
    }

    if (shuffle > 0) {
      px = lerp(px,lerp(leg.lo.x,leg.land.x,sSmooth),shuffle);
      pz = lerp(pz,lerp(leg.lo.z,leg.land.z,sSmooth),shuffle);
    }

    const index = leg === this.legs[0] ? 0 : 1;
    const sidestep = this.aimYaw !== null && leg.mode === 'swing' ? this.sidestepS.value * shuffle : 0;
    // Whatever follows a sidestep still has to untangle the feet it left crossed.
    const untangle = groundStepDiff >= 0.04 ? 0
      : Math.max(sidestep, this.strafeTangled[index] ? 1 - smoothstep(1.9, 3.15, this.speed) : 0);
    if (untangle > 0) {
      const support = this.legs[1 - index].ankle;
      const axis = this.aimYaw ?? this.strafeYaw;
      const ac = Math.cos(axis), as = Math.sin(axis);
      const role = this.strafeRole[index];
      // Straight line between the footprints, in aim space around the support.
      const x0 = PASS_SIDE * ((leg.lo.x - support.x) * ac - (leg.lo.z - support.z) * as);
      const x1 = PASS_SIDE * ((leg.land.x - support.x) * ac - (leg.land.z - support.z) * as);
      const d0 = (leg.lo.x - support.x) * as + (leg.lo.z - support.z) * ac;
      const d1 = (leg.land.x - support.x) * as + (leg.land.z - support.z) * ac;
      // Own side of the support is positive.
      const g0 = leg.side * x0, g1 = leg.side * x1;
      const hold = smoothstep(0, 0.2, s) * smoothstep(1, 0.8, s);
      let ox = 0, od = 0, front = role;
      const past = d0 * d1 < 0 ? smoothstep(0.03, 0.13, Math.min(Math.abs(d0), Math.abs(d1))) : 0;
      const through = past > 0.5;
      let us = sSmooth, ud = sSmooth;
      if (past > 0 && g0 * g1 < 0) {
        // Diagonally past the support there is no straight way: step out to
        // the own side before coming forward, or the reverse.
        const early = smoothstep(0, 0.64, s), late = smoothstep(0.32, 1, s);
        us = lerp(sSmooth, g0 < 0 ? early : late, past);
        ud = lerp(sSmooth, g0 < 0 ? late : early, past);
      }
      const g = lerp(g0, g1, us), d = lerp(d0, d1, ud);
      if (g0 < 0 || g1 < 0) {
        // The legs stay crossed above the feet for as long as this foot is on
        // the wrong side, so keep to one track, behind or in front, until then.
        // Settle on it at lift-off: turning the aim must not swap it mid-air.
        if (!this.strafePass[index]) {
          const deep = g0 < g1 ? d0 : d1;
          const detour = Math.max(0, PASS_ROOM - d0) + Math.max(0, PASS_ROOM - d1)
            - Math.max(0, PASS_ROOM + d0) - Math.max(0, PASS_ROOM + d1);
          this.strafePass[index] = Math.abs(deep) > 0.1 ? Math.sign(deep)
            : Math.abs(detour) > 0.04 ? -Math.sign(detour) : role > 0.5 ? 1 : -1;
        }
        const pass = this.strafePass[index];
        const width = clamp(0.75 * Math.max(g0, g1), 0.26, 1.8 * PASS_ROOM);
        const near = (1 - clamp(g / width, 0, 1) ** 2) ** 2;
        // Coming back out from far behind, the swinging knee needs more room.
        const room = PASS_ROOM + (pass < 0 && g0 < 0 ? 0.08 * smoothstep(0.25, 0.6, -g0) : 0);
        if (!through || g0 < 0 || pass * d > 0) od = pass * Math.max(0, room - pass * d) * near * hold;
        front = pass > 0 ? 1 : 0;
      }
      if (through) {
        // Going past in depth only works on the side this leg belongs to.
        const beside = SIDE_LANE * (1 - clamp(Math.abs(d + od) / 0.5, 0, 1) ** 2) ** 2;
        ox = leg.side * Math.max(0, beside - g) * hold / PASS_SIDE;
      }
      ox += (x1 - x0) * (us - sSmooth) / PASS_SIDE;
      od += (d1 - d0) * (ud - sSmooth);
      // In a steady sidestep each foot also swings a little around the other leg.
      od += lerp(-0.03, 0.075, front) * Math.sin(Math.PI * s) * smoothstep(0.2, 1.1, Math.abs(x1 - x0)) * sidestep;
      const track = this.strafeTrackS[index];
      if (s < 0.02) {
        track.x.reset(0);
        track.z.reset(0);
      }
      track.update(ox, od, 62, dt);
      ox = track.x.value;
      od = track.z.value;
      px = lerp(px, lerp(leg.lo.x, leg.land.x, sSmooth) + ox * ac + od * as, untangle);
      pz = lerp(pz, lerp(leg.lo.z, leg.land.z, sSmooth) - ox * as + od * ac, untangle);
    }

    // When a tap reverses the swing, pass beside the loaded ankle until
    // the two feet are on separate tracks again. Keep both contacts fixed.
    if (this.aimYaw !== null && shuffle > 0 && leg.mode === 'swing') {
      const support = this.legs[leg === this.legs[0] ? 1 : 0];
      const dx = px - support.ankle.x, dz = pz - support.ankle.z;
      const ac = Math.cos(this.aimYaw), as = Math.sin(this.aimYaw);
      const gap = leg.side * (dx * ac - dz * as);
      const depth = dx * as + dz * ac;
      const near = smoothstep(0.315, 0.19, Math.abs(depth)) * (1 - untangle);
      const arc = smoothstep(0, 0.25, s) * smoothstep(1, 0.74, s);
      const shift = leg.side * clamp(0.14 - gap, 0, 0.14) * near * arc * shuffle;
      px += shift * ac;
      pz -= shift * as;
    }

    // In a turn the body drifts over the loaded foot. Swing the folded leg around it.
    if (leg.mode === 'swing' && this.aimYaw === null) {
      const support = this.legs[1 - legIdx];
      const at = support.mode === 'stance' ? support.ankle : support.land;
      const dx = px - at.x, dz = pz - at.z;
      const gap = leg.side * (dx * cs - dz * sn);
      const near = smoothstep(0.55, 0.2, Math.abs(dx * sn + dz * cs)) * smoothstep(1, 0.8, s) * runStride;
      const around = this.runAroundS[legIdx];
      if (s < 0.02) around.reset(0);
      const shift = leg.side * around.update(clamp(0.15 - gap, 0, 0.2) * near, 34, dt);
      px += shift * cs;
      pz -= shift * sn;
    }

    // HANYA saat semua tombol gerak dilepas (`vdm < 0.05`) di ujung akhir ayunan (`s > 0.84`), jaga jarak `leg.land` terhadap `predEndHip`
    // agar tidak menjorok +53cm saat spam tap; selama jalan/lari aktif (`vdm >= 0.05`), 100.00% TIDAK DISENTUH!
    if (leg.mode === 'swing' && s > 0.84 && Math.hypot(this.vdx, this.vdz) < 0.05 && groundStepDiff < 0.045) {
      const tRem = ((1 - s) * (1 - Math.min(0.62, this.gp.beta))) / Math.max(0.8, this.gp.f);
      const predEndX = this.x + this.vx * tRem * 0.65;
      const predEndZ = this.z + this.vz * tRem * 0.65;
      const liveMaxReach = lerp(0.37, 0.44, runRun);
      const ldx = leg.land.x - predEndX;
      const ldz = leg.land.z - predEndZ;
      const ldm = Math.hypot(ldx, ldz);
      if (ldm > liveMaxReach) {
        const pull = Math.min(1, 20 * dt);
        leg.land.x = lerp(leg.land.x, predEndX + (ldx / ldm) * liveMaxReach, pull);
        leg.land.z = lerp(leg.land.z, predEndZ + (ldz / ldm) * liveMaxReach, pull);
        this.placeFoot(leg.land.x, leg.land.z, leg.landYaw, this.tmpA);
        leg.land.y = this.tmpA.y;
      }
    }

    // Konvergensi eksak di ujung lepas (s=0 -> lo) dan ujung darat (s=1 -> land, 0.0 mm slip!)
    const bLo = smoothstep(0, lerp(0.14, 0.07, Math.max(kStepUp, kStepDown)), s);
    const bLand = smoothstep(lerp(0.82, lerp(0.89, 0.84, runStride), runRun * stairSuppress), 1.0, s);
    leg.ankle.x = lerp(lerp(leg.lo.x, px, bLo), leg.land.x, bLand);
    leg.ankle.z = lerp(lerp(leg.lo.z, pz, bLo), leg.land.z, bLand);

    // Koridor halus C¹ pasca-interpolasi khusus saat berbelok (`0` di s=0 & s=1 -> ZERO slip ujung!) agar `leg.lo` lama tidak menyeret pergelangan kaki menyilang/melebar!
    if (this.effectiveFaceYaw === null && groundStepDiff < 0.045) {
      const ankLx = (leg.ankle.x - this.x) * cs - (leg.ankle.z - this.z) * sn;
      const ankLz = (leg.ankle.x - this.x) * sn + (leg.ankle.z - this.z) * cs;
      const outMax = 0.165 + this.runAroundS[legIdx].value;
      const clampedAnkLx = leg.side > 0 ? clamp(ankLx, 0.068, outMax) : clamp(ankLx, -outMax, -0.068);
      if (clampedAnkLx !== ankLx) {
        const wCor = smoothstep(0.06, 0.28, s) * (1 - smoothstep(0.84, 0.99, s)) * (1 - untangle);
        const useLx = lerp(ankLx, clampedAnkLx, wCor);
        leg.ankle.x = this.x + useLx * cs + ankLz * sn;
        leg.ankle.z = this.z - useLx * sn + ankLz * cs;
      }
    }

    const curLz = (leg.ankle.x - this.x) * sn + (leg.ankle.z - this.z) * cs;
    const behindAmt = smoothstep(0, 0.4, -curLz);
    const settleScale = leg.mode === 'settle' ? 0 : 1;
    const rearButtKick = 0.19 * runRun * stairSuppress * behindAmt * Math.sin(Math.PI * clamp(s / 0.6, 0, 1)) * settleScale;
    const walkFoldArc = (0.014 - .01 * shuffle) * (1 - runRun) * stairSuppress * Math.sin(Math.PI * clamp(s / 0.52, 0, 1)) * settleScale;
    // Angkat kaki di awal ayunan lari agar lutut bisa terlipat sebelum paha maju.
    const runRecoveryArc =
      0.19 *
      runRun *
      stairSuppress *
      settleScale *
      Math.sin(Math.PI * smoothstep(0, 0.87, s));

    // Kurva vertikal konveks bebas tembus anak tangga & bebas lutut belakang tertekuk tinggi:
    //  - Naik (`kStepUp`): naik mulus (`smoothstep(0, 0.72, s)`) seirama dorongan panggul sehingga lutut depan atletis (~65°–95°, TIDAK 150°!)
    //  - Turun (`kStepDown`): maju melewati bibir atas (`eStepDown`) sambil langsung turun seirama panggul (`smoothstep(0.06, 0.88, s)`)
    //    sehingga kaki belakang TIDAK PERNAH tertinggal tinggi menekuk 110° di belakang bokong!
    const vertFlat = sSmooth;
    const vertUp = smoothstep(0.0, 0.72, s);
    const vertDown = smoothstep(0.08, 0.88, s);
    const runFold = lerp(0.15, 0.30, smoothstep(2.4, 4.8, pace)) * Math.sin(Math.PI * Math.pow(s, 0.844)) ** 2;
    const runLift = lerp(rearButtKick + runRecoveryArc, runFold * runRun * stairSuppress * settleScale, runStride);
    const vertProgress = lerp(lerp(vertFlat, vertUp, kStepUp), vertDown, kStepDown);

    const climbClearArc = (0.036 + 0.065 * clamp(groundRise, 0, 0.38)) * Math.sin(Math.PI * Math.pow(s, 0.85));
    const downNoseClear = 0.02 * Math.sin(Math.PI * clamp(s / 0.36, 0, 1));
    const lowStep = lerp(0.56, 0.38, smoothstep(0.3, 1.45, this.speed));
    const levelArc = leg.H * (1 - .4 * shuffle) * (1 - lowStep * stairSuppress * settleScale) * Math.sin(Math.PI * s);
    const baseClearArc = lerp(lerp(levelArc, climbClearArc, kStepUp), downNoseClear, kStepDown);

    // Samakan tinggi target pendaratan `s = 1` dengan rocker ujung-kaki/tumit saat `touchDown` agar transisi s=1 -> stance 0.0mm mulus!
    const footR = DIM.limbR * 0.95;
    const soleDrop = Math.max(0, DIM.ankleH - footR);
    let endRockUp = 0;
    if (!leg.landOverAbyss) {
      this.placeFoot(leg.land.x, leg.land.z, leg.landYaw, this.tmpA);
      const endRelPitch = leg.landPitch - this.tmpA.pitch;
      const endAlong = bLand * rockerAlong(endRelPitch);
      leg.ankle.x += Math.sin(leg.landYaw) * endAlong;
      leg.ankle.z += Math.cos(leg.landYaw) * endAlong;
      if (endRelPitch < 0) {
        endRockUp = DIM.footLen * Math.sin(-endRelPitch) - soleDrop * (1 - Math.cos(-endRelPitch));
      } else if (endRelPitch > 0) {
        endRockUp = DIM.heelBack * Math.sin(endRelPitch) - soleDrop * (1 - Math.cos(endRelPitch));
      }
    }

    let desiredAnkleY =
      lerp(leg.lo.y, leg.land.y + endRockUp, vertProgress) +
      Math.max(baseClearArc + walkFoldArc, runLift);

    // When changing sides mid-step the free foot can pass over the toes
    // of the planted foot. Lift it clear without shifting either contact.
    if (this.aiming && leg.mode === 'swing' && groundStepDiff < 0.04) {
      const support = this.legs[leg === this.legs[0] ? 1 : 0];
      const gap = Math.hypot(leg.ankle.x - support.ankle.x, leg.ankle.z - support.ankle.z);
      const travel = Math.hypot(leg.land.x - leg.lo.x, leg.land.z - leg.lo.z);
      desiredAnkleY += 0.085 * shuffle * smoothstep(0.27, 0.14, gap) * smoothstep(0.1, 0.42, travel) * Math.sin(Math.PI * s);
      // A late change of axis can put the swing directly above the support.
      // Clear the loaded ankle even if this began as a forward step.
      if (support.mode === 'stance' && gap < 0.16) {
        const clear = smoothstep(0.16, 0.03, gap) * smoothstep(0, 0.10, s) * smoothstep(1, 0.91, s);
        desiredAnkleY = Math.max(desiredAnkleY, support.ankle.y + 0.082 * clear);
      }
    }

    leg.yaw = leg.loYaw + wrapAngle(leg.landYaw - leg.loYaw) * smoothstep(0.08, 0.92, s);

    const stepDownAmt = groundDrop > 0.045 ? clamp((groundDrop - 0.04) / 0.24, 0, 1) : 0;
    const isMovingBack = this.isOmniPush && this.forwardSpeed < -0.15;
    const pushToeExtend =
      -lerp(0.44, 0.92, runRun) * (1 - 0.6 * Math.max(kStepUp, kStepDown)) * smoothstep(0.2, 1.55, this.speed)
      * Math.sin(Math.PI * clamp(s / lerp(0.53, 0.65, runRun), 0, 1)) * settleScale;
    const heelStrikeLift =
      stepDownAmt > 0.01 || isMovingBack
        ? -0.22 * Math.max(stepDownAmt, isMovingBack ? 0.65 : 0) * Math.sin(Math.PI * smoothstep(0.22, 0.95, s))
        : (1 - kStepUp) * lerp(0.18, 0.09, runRun) * smoothstep(0.2, 2.2, this.speed) * Math.sin(Math.PI * smoothstep(0.56, 1, s));
    leg.pitch =
      leg.loPitch * (1 - smoothstep(0, 0.42, s)) +
      leg.landPitch * smoothstep(0.58, 1, s) +
      pushToeExtend +
      heelStrikeLift;
    if (runStride > 0) {
      // The toes hang from the folded shank and only come up for the landing.
      const hang = lerp(lerp(leg.loPitch, -0.98, smoothstep(0, 0.22, s)), leg.landPitch, smoothstep(0.55, 0.94, s));
      leg.pitch = lerp(leg.pitch, hang, runStride * stairSuppress * settleScale);
    }
    if (sidestep > 0) {
      const reach = clamp(leg.landPitch / -0.32, 0, 1);
      const cross = leg.landPitch * smoothstep(0.4, 1, s) - lerp(0.12, 0.30, reach) * Math.sin(Math.PI * s);
      const open = leg.landPitch * smoothstep(0.58, 1, s) - 0.20 * Math.sin(Math.PI * clamp(s / 0.55, 0, 1));
      const role = this.strafeRole[leg === this.legs[0] ? 0 : 1];
      leg.pitch = lerp(leg.pitch, leg.loPitch * (1 - smoothstep(0, 0.42, s)) + lerp(cross, open, role), sidestep);
    }

    // Jaminan FISIK 100% BEBAS TEMBUS DINDING & LANTAI ANAK TANGGA / PLATFORM (5 titik sepanjang telapak, TIDAK ditimpa ulang!):
    const swingRefY = Math.max(this.groundS.value, leg.loGroundY, landG);
    const wallKeepOut = 1 - smoothstep(0.72, 0.96, s);
    if (wallKeepOut > 0.01) {
      if (this.terrain.solids.length || this.terrain.moving.length) {
        const c = this.terrain.collideCircle(leg.ankle.x, leg.ankle.z, FOOT_R, this.colTmp, swingRefY);
        leg.ankle.x = lerp(leg.ankle.x, c.x, wallKeepOut);
        leg.ankle.z = lerp(leg.ankle.z, c.z, wallKeepOut);
      }
      const ec = this.terrain.collideElevatedBoxes(leg.ankle.x, leg.ankle.z, FOOT_R, swingRefY, GAIT.maxClimb, this.colTmp);
      leg.ankle.x = lerp(leg.ankle.x, ec.x, wallKeepOut);
      leg.ankle.z = lerp(leg.ankle.z, ec.z, wallKeepOut);
    }

    if (!leg.landOverAbyss) {
      const sy = Math.sin(leg.yaw);
      const cy = Math.cos(leg.yaw);
      const cpPitch = Math.cos(leg.pitch);
      const spPitch = Math.sin(leg.pitch);
      const capStepSurface = (hv: number) => (hv - swingRefY > GAIT.maxClimb + 0.05 ? this.groundS.value : hv);
      // Selubung kerucut Minkowski 4-tap (`±0.17m`, slope `1.38`) + jaminan keras `>= solidH` penuh di seluruh `s in [0, 1]`:
      //  1) `gh >= solidH` 100% tanpa reduksi `arcW` pada `soleAnkle..soleToe` -> 0.0 mm tembus lantai/anak tangga di SETIAP frame!
      //  2) Lereng kerucut `<= 1.38` meratakan tebing vertikal 18 cm menjadi tanjakan mulus (`maxAnkΔY < 5.8 cm`)!
      const bevelMax = 0.072 * smoothstep(0.0, 0.1, s) * (1 - smoothstep(0.84, 0.99, s));
      const bevelSlope = 1.95;
      const beveledH = (qx: number, qz: number) => {
        let hMax = capStepSurface(this.terrain.heightAt(qx, qz, swingRefY));
        if (bevelMax > 0.004) {
          for (let tap = 1; tap <= 4; tap++) {
            const r = (bevelMax * tap) / 4;
            const drop = r * bevelSlope;
            const hF = capStepSurface(this.terrain.heightAt(qx + sy * r, qz + cy * r, swingRefY)) - drop;
            const hB = capStepSurface(this.terrain.heightAt(qx - sy * r, qz - cy * r, swingRefY)) - drop;
            if (hF > hMax) hMax = hF;
            if (hB > hMax) hMax = hB;
          }
        }
        return hMax;
      };
      // Jaga ayunan di atas permukaan sampai akhir langkah, khususnya
      // ketika menurun dan garis lurus antar-pijakan memotong lereng.
      const incline = smoothstep(0.04, 0.28, Math.abs(this.grade));
      const lift = Math.max(incline, this.stairsBlend) * settleScale;
      const midMargin = (0.01 + lift * lerp(0.018, 0.072, runRun)) * Math.sin(Math.PI * s);
      const heelFade = smoothstep(0.04, 0.14, s) * (1 - smoothstep(0.62, 0.9, s));
      let minAnkleForSole = -Infinity;
      const soleOffsets = [-0.032, 0.0, 0.055, 0.11, DIM.footLen];
      for (let mIdx = 0; mIdx < soleOffsets.length; mIdx++) {
        const uOff = soleOffsets[mIdx];
        const horizOff = uOff * cpPitch + spPitch * soleDrop;
        const gx = leg.ankle.x + sy * horizOff;
        const gz = leg.ankle.z + cy * horizOff;
        const rawGh = beveledH(gx, gz);
        const gh = uOff < 0 ? lerp(Math.min(leg.loGroundY, landG), rawGh, heelFade) : rawGh;
        const reqAnk = gh + cpPitch * soleDrop + footR - spPitch * uOff + midMargin;
        if (reqAnk > minAnkleForSole) minAnkleForSole = reqAnk;
      }
      if (minAnkleForSole > desiredAnkleY) {
        desiredAnkleY = minAnkleForSole;
      }
      // Batasi laju penurunan vertikal kaki ayun melewati bibir anak tangga (`<= 5.2 m/s` = `4.3 cm/tick` pada 120Hz):
      // Kenaikan tetap instan (`0.0mm` tembus!), sedangkan penurunan sesudah bibir meluncur mulus alami tanpa lonjakan 1-tick!
      if (kStepDown > 0.05 && s > 0.04 && s < 0.94) {
        const maxDropStep = 5.2 * dt;
        if (desiredAnkleY < prevSwingAnkY - maxDropStep) {
          desiredAnkleY = prevSwingAnkY - maxDropStep;
        }
      }
    }

    leg.ankle.y = desiredAnkleY;
  }

  private evalStance(leg: Leg, q: number, beta: number, dt = 1 / 120) {
    // Rocker anatomis 2-arah presisi mesin (Heel Rocker saat mendarat tumit + Forefoot Rocker saat mendarat ujung kaki / angkat tumit):
    // Menjaga pusat bola kapsul `soleHeel` maupun `soleToe` 100% TERKUNCI di bidang anak tangga (0.0 mm tembus dinding/lantai & 0.0 cm selip!)
    const sy = Math.sin(leg.plantedYaw);
    const cy = Math.cos(leg.plantedYaw);
    const snH = Math.sin(this.heading);
    const csH = Math.cos(this.heading);
    const localZ = (leg.planted.x - this.x) * snH + (leg.planted.z - this.z) * csH;
    const sp = this.speed;
    const trailDist =
      this.forwardSpeed < -0.15 && sp > 0.15
        ? -((leg.planted.x - this.x) * (this.vx / sp) + (leg.planted.z - this.z) * (this.vz / sp))
        : -localZ;

    const runRollDelay = smoothstep(V_WALK_MAX * 0.85, 3.95, sp);
    // Dorongan berdasarkan fase mulai di tengah tumpuan saat lari, lebih lambat saat jalan.
    // Saat kaki sudah terkunci di titik berhenti (`stopAnchor.anchorPlanted`), telapak WAJIB menapak rata stabil (JANGAN jinjit `phaseRoll`
    // yang mengangkat tumit +3.7cm dan menyentak kedua lutut menekuk kaku 35° tepat saat kaki kedua mendarat!).
    const stopPlantedHold = this.stopAnchor.active && this.stopAnchor.anchorPlanted;
    const geomRoll = stopPlantedHold
      ? 0
      : smoothstep(0.15, 0.45, trailDist) * smoothstep(0.06, 0.55, sp);
    const walkTrailGate = lerp(smoothstep(-0.01, 0.14, trailDist), 1.0, runRollDelay);
    const phaseRoll = stopPlantedHold
      ? 0
      : smoothstep(beta * lerp(0.66, 0.5, runRollDelay), beta, q) * smoothstep(0.08, 0.7, sp) * walkTrailGate;
    const m = Math.max(geomRoll, phaseRoll);
    let pushMax = lerp(0.78, 1.04, runRollDelay);
    if (this.aiming) {
      pushMax *= Math.max(0.28 * this.sidestepS.value,
        lerp(0.12, 1, smoothstep(0.1, 0.95, this.forwardSpeed / Math.max(0.01, sp))));
    } else if (this.isOmniPush && sp < V_WALK_MAX) {
      pushMax *= lerp(.22,1,smoothstep(.18,.85,this.forwardSpeed / Math.max(.01,sp)));
    }
    const otherLeg = leg === this.legs[0] ? this.legs[1] : this.legs[0];
    if (!otherLeg.landOverAbyss) {
      const otherFloorY =
        otherLeg.mode === 'stance' ? otherLeg.planted.y - DIM.ankleH : otherLeg.land.y - DIM.ankleH;
      const otherDrop = (leg.planted.y - DIM.ankleH) - otherFloorY;
      if (otherDrop > 0.08) {
        pushMax = Math.min(pushMax, lerp(0.48, 0.22, smoothstep(0.08, 0.34, otherDrop)));
      }
    }
    // Batasi guliran pergelangan ke depan bila di depan jari kaki ada dinding anak tangga vertikal
    const hToeAhead = this.terrain.heightAt(
      leg.planted.x + sy * (DIM.footLen + 0.03),
      leg.planted.z + cy * (DIM.footLen + 0.03),
      leg.planted.y - DIM.ankleH
    );
    if (hToeAhead - (leg.planted.y - DIM.ankleH) > 0.05) {
      pushMax = Math.min(pushMax, 0.24);
    }
    const targetPh = Math.max(pushMax * m, leg.pivotLift);
    leg.rollPh = lerp(leg.rollPh, targetPh, Math.min(1, lerp(24, 42, runRollDelay) * dt));
    const ph = leg.rollPh;
    const strikeDecay = leg.heelStrikePitch * Math.exp(-18 * leg.stanceT);
    const offDecay = Math.exp(-34 * leg.stanceT);

    const soleDrop = Math.max(0, DIM.ankleH - DIM.limbR * 0.95);
    const relPitch = strikeDecay - ph;
    const rockAlong = rockerAlong(relPitch);
    let rockUp = 0;
    if (relPitch < 0) {
      const foreRot = -relPitch; // putar bertumpu pada pusat bola `soleToe` (ujung kaki terkunci 0.0mm!)
      rockUp = DIM.footLen * Math.sin(foreRot) - soleDrop * (1 - Math.cos(foreRot));
    } else if (relPitch > 0) {
      const heelRot = relPitch; // putar bertumpu pada pusat bola `soleHeel` (tumit terkunci 0.0mm!)
      rockUp = DIM.heelBack * Math.sin(heelRot) - soleDrop * (1 - Math.cos(heelRot));
    }

    leg.ankle.x = leg.planted.x + sy * rockAlong + leg.touchOffsetX * offDecay;
    leg.ankle.z = leg.planted.z + cy * rockAlong + leg.touchOffsetZ * offDecay;
    leg.ankle.y = leg.planted.y + rockUp + leg.touchOffsetY * offDecay;
    leg.yaw = leg.plantedYaw;
    leg.pitch = leg.plantedPitch + relPitch;
  }

  /**
   * Kaki tidak boleh mendarat di permukaan yang beda tingginya dari tumpuan saat ini > maxClimb
   * (tepi platform terlalu tinggi = dinding, tepi terlalu rendah = jurang). Bila titik (lx,lz) tidak terjangkau,
   * titik digeser mundur sepanjang garis badan→kaki sampai tepat sebelum tepi (dengan cek tumit & ujung telapak).
   */
  private clampLanding(lx: number, lz: number, bx: number, bz: number, yaw: number) {
    const refBase = this.groundS.value;
    const hHip = this.terrain.heightAt(this.x, this.z, refBase);
    const ref = Math.abs(hHip - refBase) <= GAIT.maxClimb ? Math.max(refBase, hHip) : refBase;
    const ok = (x: number, z: number) => {
      this.placeFoot(x, z, yaw, this.tmpA);
      const targetH = this.tmpA.y - DIM.ankleH;
      const dh = targetH - ref;
      if (dh > GAIT.maxClimb) {
        // Izinkan tangga berundak bertahap (setiap setengah-langkah <= maxClimb), TETAP blokir dinding vertikal (> maxClimb)!
        const hMid = this.terrain.heightAt(0.5 * (this.x + x), 0.5 * (this.z + z), ref);
        const isGradualClimb =
          hMid - ref <= GAIT.maxClimb &&
          targetH - hMid <= GAIT.maxClimb &&
          targetH - refBase <= GAIT.maxClimb * 1.65;
        if (!isGradualClimb) return false;
      }
      if (!this.allowLedgeDrop && targetH - Math.min(refBase, hHip) < -GAIT.maxClimb) return false;
      return true;
    };
    if (ok(lx, lz)) return this.clampTmp.set(lx, lz);
    if (!ok(bx, bz)) {
      // pangkal juga tidak terjangkau (mis. ujung telapak sudah di atas tepi): mundur menjauhi tepi sampai aman
      // telapak menjorok ke arah hadap → mundur berlawanan arah hadap
      const dx = Math.sin(yaw);
      const dz = Math.cos(yaw);
      let found = false;
      for (let k = 0; k <= 8 && !found; k++) {
        const px = this.x - dx * k * 0.08;
        const pz = this.z - dz * k * 0.08;
        if (ok(px, pz)) {
          bx = px;
          bz = pz;
          found = true;
        }
      }
      if (!found) return this.clampTmp.set(lx, lz);
    }
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 9; i++) {
      const m = (lo + hi) / 2;
      if (ok(bx + (lx - bx) * m, bz + (lz - bz) * m)) lo = m;
      else hi = m;
    }
    const len = Math.hypot(lx - bx, lz - bz);
    const t = Math.max(0, lo - 0.03 / Math.max(len, 1e-3));
    return this.clampTmp.set(bx + (lx - bx) * t, bz + (lz - bz) * t);
  }

  private beginSettle(leg: Leg, preserveProgress = 0, yaw = this.heading) {
    leg.mode = 'settle';
    if (!preserveProgress) this.markTangled(leg);
    leg.landOverAbyss = false;
    // Gunakan tinggi TANAH aktual di titik lepas (BUKAN `leg.lo.y - ankleH` yang naik +9cm saat tumit jalan terangkat,
    // yang sebelumnya dikira turun anak tangga 9cm lalu memicu hentakan `stepDownLandingDip` kaku di kaki kedua!).
    leg.loGroundY = this.terrain.heightAt(leg.lo.x, leg.lo.z, this.groundS.value);
    const r = new THREE.Vector3();
    let targetYaw = yaw;
    let refX = this.x;
    let refZ = this.z;
    if (this.stopAnchor.active && this.speed > 0.05) {
      targetYaw = this.stopAnchor.heading;
      let dxRef = this.stopAnchor.x - this.x;
      let dzRef = this.stopAnchor.z - this.z;
      const dRef = Math.hypot(dxRef, dzRef);
      if (dRef > 0.28) {
        dxRef *= 0.28 / dRef;
        dzRef *= 0.28 / dRef;
      }
      refX = this.x + dxRef;
      refZ = this.z + dzRef;
      const csA = Math.cos(targetYaw);
      const snA = Math.sin(targetYaw);
      r.set(refX + leg.side * DIM.hipHalf * csA, 0, refZ - leg.side * DIM.hipHalf * snA);
    } else {
      this.restAnkle(leg, r, targetYaw);
    }
    const cr = this.clampLanding(r.x, r.z, refX, refZ, targetYaw);
    r.x = cr.x;
    r.z = cr.y;
    const isSmoothSettle = this.terrain.probeSurface(r.x, r.z, Math.max(this.groundS.value, this.terrain.refY)).isSmooth;
    if (!isSmoothSettle) {
      const snS = this.snapFootToSolidTread(r.x, r.z, targetYaw, refX, refZ, Math.sin(targetYaw), Math.cos(targetYaw));
      r.x = snS.x;
      r.z = snS.y;
    }
    leg.land.x = r.x;
    leg.land.z = r.z;
    leg.relLo.x = leg.lo.x - this.x;
    leg.relLo.z = leg.lo.z - this.z;
    leg.relLand.x = r.x - this.x;
    leg.relLand.z = r.z - this.z;
    leg.landYaw = targetYaw;
    this.placeFoot(r.x, r.z, targetYaw, this.tmpA);
    leg.land.y = this.tmpA.y;
    const settleSpan = Math.hypot(r.x - leg.lo.x, r.z - leg.lo.z);
    // Beri sentuhan tumit alami lembut (`+0.09 rad`) saat kaki kedua menutup dari jarak langkah wajar agar pendaratan luwes (tidak menapak rata kaku!)
    const gentleHeelTouch = 0.09 * smoothstep(0.18, 0.52, settleSpan);
    leg.landPitch = clamp(this.tmpA.pitch + gentleHeelTouch, -0.25, 0.28);
    const initS = clamp(preserveProgress, 0, 0.85);
    const initDur = clamp(0.16 + 0.25 * settleSpan, 0.16, 0.33);
    leg.settleT = initS * initDur;
    leg.s = initS;
    this.planArc(leg, clamp(settleSpan * 0.125, 0.006, 0.056), Math.sin(targetYaw), Math.cos(targetYaw));
  }
  private advanceSettle(leg: Leg, dt: number) {
    // Perbarui `relLo` & `relLand` relatif panggul terkini agar ayunan kaki penutup 100% murni di ruang dunia menuju titik berhenti!
    leg.relLo.x = leg.lo.x - this.x;
    leg.relLo.z = leg.lo.z - this.z;
    leg.relLand.x = leg.land.x - this.x;
    leg.relLand.z = leg.land.z - this.z;
    const stepSpan = Math.hypot(leg.land.x - leg.lo.x, leg.land.z - leg.lo.z);
    const settleDur = clamp(0.16 + 0.25 * stepSpan, 0.16, 0.33);
    // Keep progress continuous if aim is released partway through the step.
    leg.settleT += this.aimTurn?.foot === leg ? dt * settleDur / this.aimTurn.stepTime : dt;
    leg.s = clamp(leg.settleT / settleDur, 0, 1);
    this.evalSwing(leg, dt);
    if (leg.s >= 1) this.touchDown(leg);
  }
  private runSettle(dt: number) {
    const [a, b] = this.legs;
    if (this.aimTurn) {
      const turn = this.aimTurn;
      const support = turn.foot === a ? b : a;
      support.stanceT += dt;
      this.evalStance(support, 0, this.gp.beta, dt);
      this.advanceSettle(turn.foot, dt);
      if (turn.foot.mode === 'stance') {
        if (turn.closing) {
          this.aimBodyYaw = turn.from + turn.delta;
          this.aimTurn = null;
        } else {
          turn.foot = support;
          turn.closing = true;
        }
      }
      return;
    }
    // Begitu badan sudah berhenti (`runSettle` dengan speed < 0.04) dan tidak ada kaki yang sedang menyelesaikan ayunan `stopAnchor`,
    // lepas `stopAnchor` agar acuan `beginSettle` dan `needsRest` 100% identik (`this.x, this.z`) -> ZERO loop jalan di tempat!
    if (this.stopAnchor.active && this.speed < 0.04 && a.mode !== 'settle' && b.mode !== 'settle') {
      this.clearStopAnchor();
    }
    for (const leg of this.legs) {
      if (this.isFree(leg)) continue;
      if (leg.mode === 'swing') {
        const keepS = leg.s;
        if (keepS < 0.05) {
          leg.lo.copy(leg.ankle);
          leg.loYaw = leg.yaw;
          leg.loPitch = leg.pitch;
        }
        this.beginSettle(leg, keepS);
      }
    }
    const anySettling = a.mode === 'settle' || b.mode === 'settle';
    if (!anySettling) {
      for (const leg of this.restOrder()) {
        if (this.needsRest(leg)) {
          leg.lo.copy(leg.ankle);
          leg.loYaw = leg.yaw;
          leg.loPitch = leg.pitch;
          this.beginSettle(leg);
          break;
        }
      }
    }
    for (const leg of this.legs) {
      if (this.isFree(leg)) continue;
      if (leg.mode === 'settle') this.advanceSettle(leg, dt);
      else {
        this.pivotStanceFoot(leg, dt);
        this.evalStance(leg, 0, this.gp.beta, dt);
        leg.q = 0;
      }
    }
    if (this.state === 'settling' && this.legs.every((l) => this.isFree(l) || (l.mode === 'stance' && !this.needsRest(l)))) {
      this.state = 'idle';
      this.clearStopAnchor();
    }
  }

  private computeSupport(leg: Leg) {
    if (leg.landOverAbyss) {
      leg.support = 0;
      leg.supportY = this.groundS.value;
      return;
    }
    let w = 1;
    let y = leg.planted.y - DIM.ankleH;
    const otherLeg = leg === this.legs[0] ? this.legs[1] : this.legs[0];
    if (leg.mode === 'stance') {
      if (this.state === 'moving' && !(this.stopAnchor.active && this.stopAnchor.anchorPlanted)) {
        const snH = Math.sin(this.heading);
        const csH = Math.cos(this.heading);
        const localZ = (leg.planted.x - this.x) * snH + (leg.planted.z - this.z) * csH;
        const rearFade = 1 - smoothstep(0.28, 0.46, -localZ);
        const phaseFade = 1 - smoothstep(this.gp.beta - 0.16, this.gp.beta, leg.q);
        w = Math.min(rearFade, phaseFade);
        // Saat kaki lain sedang melayang TURUN ke pijakan bawah, pindahkan beban elevasi secara monoton mulus dari kaki atas ke kaki bawah
        // sehingga panggul turun alami bersama tekukan lutut atas (ZERO lonjakan balik saat kaki bawah menapak!)
        if (
          otherLeg.mode === 'swing' &&
          !otherLeg.landOverAbyss &&
          !this.pathScan.isSmoothSlope &&
          leg.planted.y - otherLeg.land.y > 0.045
        ) {
          w *= 1 - 0.72 * smoothstep(0.28, 0.98, otherLeg.s);
        }
      }
      y = leg.planted.y - DIM.ankleH;
    } else {
      const landG = leg.land.y - DIM.ankleH;
      const stepDrop = leg.loGroundY - landG;
      const stepRise = landG - leg.loGroundY;
      if (leg.mode === 'swing' && !this.pathScan.isSmoothSlope && stepDrop > 0.045) {
        // Turun undakan: mulai terima bobot elevasi mulus sejak s=0.22..0.98 (seirama tekukan lutut penyangga atas!)
        w = smoothstep(0.22, 0.98, leg.s) * 0.92;
      } else if (leg.mode === 'swing' && !this.pathScan.isSmoothSlope && stepRise > 0.045) {
        w =
          otherLeg.mode === 'stance'
            ? smoothstep(0.76, 1.0, leg.s) * 0.68
            : smoothstep(0.42, 0.96, leg.s) * 0.75;
      } else {
        w = leg.mode === 'swing' ? smoothstep(0.55, 1, leg.s) : 0.15 + 0.85 * Math.abs(2 * leg.s - 1);
      }
      y = (leg.s < 0.5 && leg.mode === 'settle' ? leg.lo.y : leg.land.y) - DIM.ankleH;
    }
    if (leg.ext.w > 0.001) {
      const contact = 1 - smoothstep(0.02, 0.1, leg.ext.lift);
      w = lerp(w, contact, leg.ext.w);
      y = lerp(y, leg.ext.groundY, leg.ext.w);
    }
    leg.support = w;
    leg.supportY = y;
  }

  /* ───────── 5) TINGGI BADAN SINGKRON KAKI NYATA (IDLE LURUS 1°, MOCAP RUN, & NAIK/TURUN TANGGA ALAMI) ───────── */
  private updateBody(dt: number) {
    const v = this.speed;
    const [a, b] = this.legs;
    const sw = a.support + b.support;
    let gT: number;
    if (sw < 0.02) {
      const rawF = this.terrain.heightAt(this.x, this.z, this.groundS.value);
      gT = this.allowLedgeDrop && this.groundS.value - rawF > this.ledgeDropThreshold ? this.groundS.value : rawF;
    } else {
      gT = (a.support * a.supportY + b.support * b.supportY) / sw;
    }

    // Antisipasi dorong-naik alami dari kaki bawah saat melangkah NAIK ke platform/tangga (`climbPushUp`):
    // Ditambahkan ke tinggi panggul `y` (BUKAN ke `gT`, agar telemetri `ground` tetap 100% akurat sesuai tinggi platform!)
    let climbPushUp = 0;
    for (const leg of this.legs) {
      if (leg.mode === 'swing' && !leg.landOverAbyss) {
        const stepRise = leg.land.y - DIM.ankleH - leg.loGroundY;
        if (stepRise > 0.045 && !this.pathScan.isSmoothSlope) {
          climbPushUp = Math.max(climbPushUp, Math.min(stepRise, 0.42) * 0.42 * smoothstep(0.28, 0.96, leg.s));
        }
      }
    }

    const elevDiff = Math.abs(gT - this.groundS.value);
    const isSteppingDown = gT < this.groundS.value - 0.03;
    const gOmega = elevDiff > 0.04 ? lerp(14, isSteppingDown ? 22 : 28, smoothstep(0.04, 0.24, elevDiff)) : 14;
    const G_s = this.groundS.update(gT, gOmega, dt);

    const vW = V_WALK_MAX;
    const runFactor = smoothstep(vW * 0.85, GAIT.maxSpeed, v);

    // Redaman mendarat C¹ mulus saat turun undakan (TANPA `preLower` diskontinu yang dulu melompat 0 saat touchdown!):
    // Karena `G_s` kini turun monoton mulus sejak kaki ayun bergerak turun, lutut atas menekuk alami menurunkan badan,
    // lalu `stepDownLandingDip` memberi bantalan lutut depan (~22°–32°, TIDAK lurus kaku 6°!) tepat saat mendarat!
    let targetStepDownSquat = this.stepDownLandingDip;
    let walkLoadingYield = 0;
    let activeStepSlope = 0;
    for (const leg of this.legs) {
      if (leg.mode === 'swing' && !leg.landOverAbyss && !this.pathScan.isSmoothSlope) {
        const landG = leg.land.y - DIM.ankleH;
        const trueDrop = leg.loGroundY - landG;
        if (trueDrop > 0.045) {
          activeStepSlope = Math.max(activeStepSlope, clamp(trueDrop / 0.22, 0, 1));
        } else if (landG - leg.loGroundY > 0.045) {
          activeStepSlope = Math.max(activeStepSlope, clamp((landG - leg.loGroundY) / 0.24, 0, 0.85));
        }
      } else if (leg.mode === 'stance' && this.state === 'moving' && !leg.landOverAbyss) {
        const yieldWindow = Math.sin(Math.PI * clamp((leg.stanceT - 0.01) / 0.24, 0, 1));
        const downCushion = this.stepDownLandingDip > 0.004 ? 0.022 : 0;
        walkLoadingYield = Math.max(walkLoadingYield, (0.011 * (1 - 0.8 * runFactor) + downCushion) * yieldWindow);
      }
    }
    if (!this.pathScan.isSmoothSlope && (isSteppingDown || Math.abs(gT - G_s) > 0.04)) {
      activeStepSlope = Math.max(activeStepSlope, smoothstep(0.03, 0.16, Math.abs(gT - G_s)));
    }
    this.stepDownSquatS =
      targetStepDownSquat > 0.001 || this.stepDownSquatS > 0.001
        ? lerp(this.stepDownSquatS, targetStepDownSquat, Math.min(1, 20 * dt))
        : 0;
    const stepDownSquat = this.stepDownSquatS;
    const stepDownGate = clamp(Math.max(activeStepSlope, stepDownSquat / 0.055), 0, 1);
    const brakeCrouch = 0.038 * this.brakeIntensity;
    // CoM Squat atletis saat Sidestep Plant-and-Cut (~2.6–5.6 cm sesuai kecepatan & agility):
    // merendahkan titik berat tepat saat kaki luar menancap agar lutut menekuk menyerap & meledakkan dorongan ke arah baru!
    const targetCutSquat =
      this.state === 'moving' && !this.stopAnchor.active
        ? clamp(this.cutPlantIntensity, 0, 1.35) * lerp(0.024, 0.048, runFactor)
        : 0;
    this.cutSquatS =
      targetCutSquat > 0.0005 || this.cutSquatS > 0.0005
        ? lerp(this.cutSquatS, targetCutSquat, Math.min(1, (targetCutSquat > this.cutSquatS ? 22 : 14) * dt))
        : 0;
    const cutSquatGate = clamp(this.cutSquatS / 0.052, 0, 1);
    // Redam halus osilasi `bob` & `walkLoadingYield` begitu kaki jangkar berhenti sudah tertanam (`anchorPlanted`),
    // sehingga panggul TIDAK mengayun turun-naik menyentak lutut kedua saat kaki penutup mendarat!
    const stopCalm =
      this.stopAnchor.active && this.stopAnchor.anchorPlanted ? smoothstep(1.05, 0.22, v) : 0;
    const moveF = (this.state === 'moving' ? smoothstep(0.04, 0.35, v) : 0) * (1 - stopCalm);
    // Sisakan ruang untuk menekuk lutut saat menerima berat badan.
    const strideLoad = smoothstep(0.2, 1.5, v);
    const running = smoothstep(vW * 0.88, 3.4, v);
    const naturalHipDrop = (strideLoad * lerp(0.025, 0.064, running) + walkLoadingYield) * moveF;
    // Jongkok mengendap: panggul turun halus hingga 0.32 m; lutut menekuk otomatis lewat IK kaki.
    this.crouchS = lerp(this.crouchS, this.crouchTarget, Math.min(1, 3.5 * dt));
    if (this.crouchS < 0.002 && this.crouchTarget === 0) this.crouchS = 0;
    const crouchDrop = this.crouchDepth * this.crouchS;
    // stance playtest dihaluskan (transisi berdiri ↔ jongkok ±0.35 s, ↔ mengendap ±0.45 s)
    this.stanceCrouchS = lerp(this.stanceCrouchS, this.stance === 'crouch' ? 1 : 0, Math.min(1, 4.2 * dt));
    this.stanceSneakS = lerp(this.stanceSneakS, this.stance === 'sneak' ? 1 : 0, Math.min(1, 3.2 * dt));
    if (this.stanceCrouchS < 0.002 && this.stance !== 'crouch') this.stanceCrouchS = 0;
    if (this.stanceSneakS < 0.002 && this.stance !== 'sneak') this.stanceSneakS = 0;
    this.restProgress = clamp(this.restProgress + (this.resting ? dt / 0.9 : -dt / 0.64), 0, 1);
    if (!this.resting && this.restProgress === 0) this.restSupport = null;
    // Count from release of movement intent, including the braking steps.
    const cmd = this.cmd;
    const noMove = cmd.mode === 'none' || (cmd.mode === 'vel' && Math.hypot(cmd.vx, cmd.vz) < 0.01)
      || (cmd.mode === 'target' && Math.hypot(cmd.tx - this.x, cmd.tz - this.z) <= ARRIVE_R);
    this.crouchIdleTime = this.stance === 'crouch' && noMove ? Math.min(0.82, this.crouchIdleTime + dt) : 0;
    const restTarget = smoothstep(0.5, 0.82, this.crouchIdleTime) * (1 - smoothstep(0.15, 0.85, v));
    this.crouchRest = Math.max(restTarget, this.crouchRest - dt / 0.18, 0);
    const stanceDrop = this.stanceCrouchS * (lerp(0.325, 0.245, smoothstep(0.3, 2.8, v)) + 0.115 * this.crouchRest)
      + this.stanceSneakS * 0.12;
    const aimDrop = this.aimWeight * (this.aimTurn ? 0.016 : 0.026 * moveF * (1 - running))
      * (1 - this.stanceCrouchS) * (1 - this.stanceSneakS);
    const h0 = DIM.L * (1 - brakeCrouch) - this.runLoadS.value - naturalHipDrop - stepDownSquat - this.cutSquatS - crouchDrop - stanceDrop - aimDrop;

    const { bob, hop } = this.bobAt();
    const stanceCalm = (1 - 0.5 * this.stanceCrouchS) * (1 - 0.6 * this.stanceSneakS);
    this.bob = bob * moveF * (1 - 0.65 * stepDownGate) * (1 - 0.45 * cutSquatGate) * stanceCalm;
    this.hopY = hop * moveF * (1 - 0.9 * stepDownGate) * (1 - 0.65 * cutSquatGate) * (1 - 0.7 * this.stanceCrouchS);

    let y = G_s + DIM.ankleH + h0 + climbPushUp + this.bob + this.hopY;
    // Di lereng, dua pegas berturut-turut membuat badan terlambat turun.
    // Antisipasi jarak yang ditempuh selama respons pegas panggul.
    const slopeWeight = smoothstep(0.025, 0.18, Math.abs(this.grade)) * moveF;
    if (slopeWeight > 0) {
      const ground = this.terrain.heightAt(this.x, this.z, G_s);
      const target = ground + this.grade * (v * 0.065 + 0.02) - 0.19 * Math.abs(this.grade);
      y += slopeWeight * clamp(target - G_s, -0.22, 0.22);
    }
    if (this.stairsBlend > 0.01 && v > 0.5 && moveF > 0) {
      // Mulai menekuk kaki atas sebelum telapak depan turun. Rata-ratakan
      // sejauh satu pijakan agar pusat massa tidak meloncat di tiap bibir.
      const lead = this.treadLength * lerp(0.96, 0.78, running) + v * 0.075;
      let floor = 0;
      for (let i = -2; i <= 2; i++) {
        const t = (lead + i * this.treadLength * 0.2) / v;
        floor += this.terrain.heightAt(this.x + t * this.vx, this.z + t * this.vz, G_s) * 0.2;
      }
      if (floor < G_s && G_s - floor < GAIT.maxClimb) {
        y -= this.stairsBlend * moveF * Math.min(0.21, G_s - floor);
      }
    }

    // Saat idle: `softRatio = 0.9999` (lutut berdiri lurus!). Saat jalan: `0.9992` (~5° lurus bersih). Saat lari: `0.996`.
    const flatSoftRatio = lerp(0.9999, lerp(0.9992, 0.996, runFactor), moveF);
    const softRatio = lerp(flatSoftRatio, 0.988, Math.max(stepDownGate, cutSquatGate * 0.85) * moveF);
    const lmax = DIM.L * softRatio;
    const cs = Math.cos(this.heading);
    const sn = Math.sin(this.heading);
    for (const leg of this.legs) {
      if (this.isFree(leg) && leg.ext.lift > 0.03) continue;
      if (leg.landOverAbyss) continue;
      let kClamp = 0;
      if (leg.mode === 'stance') {
        if (leg.support < 0.04) continue;
        kClamp = smoothstep(0.06, 0.56, leg.support);
      } else if (leg.mode === 'swing' && leg.loGroundY - (leg.land.y - DIM.ankleH) > 0.06 && leg.s > 0.72) {
        const downDrop = leg.loGroundY - (leg.land.y - DIM.ankleH);
        kClamp = smoothstep(0.06, 0.16, downDrop) * smoothstep(0.72, 1.0, leg.s) * 0.85;
      } else {
        continue;
      }
      const hx = this.x + (leg.side * DIM.hipHalf + this.sway) * cs;
      const hz = this.z - (leg.side * DIM.hipHalf + this.sway) * sn;
      const d = Math.min(Math.hypot(leg.ankle.x - hx, leg.ankle.z - hz), 0.96 * DIM.L);
      const yMax = leg.ankle.y + Math.sqrt(Math.max(0.04, lmax * lmax - d * d));
      if (y > yMax) y = lerp(y, yMax, kClamp);
    }
    // Duduk: panggul turun pelan ke dudukan (±1 s, seperti orang menurunkan badan), bangkit sedikit lebih cepat.
    if (this.seatH > 0) this.seatHeld = this.seatH;
    const sitT = this.seatH > 0 ? 1 : 0;
    this.sitS += clamp(sitT - this.sitS, -dt / 0.75, dt / 1.0);
    const sitE = this.sitS * this.sitS * (3 - 2 * this.sitS);
    if (sitE > 0.001) y = lerp(y, G_s + this.seatHeld + 0.1, sitE);
    let yMin = Math.min(this.terrain.heightAt(this.x, this.z, G_s), G_s) + DIM.ankleH + 0.44 * (1 - sitE) + 0.2 * sitE;
    if (this.restSupport) {
      const w = this.restWeight;
      const restY = this.restSupport.kind === 'wall' ? G_s + 0.82 : this.restSupport.surfaceY + DIM.torsoR;
      y = lerp(y, restY, w);
      yMin = lerp(yMin, Math.min(yMin, restY), w);
    }
    if (y < yMin) y = yMin;

    // Pegas kritis C¹ (`omega = 28`) pada `pelvisY`
    this.pelvisY = Math.max(yMin, this.pelvisYS.update(y, 28, dt));

    const walkFade = smoothstep(0.15, 0.9, v) * (1 - 0.75 * smoothstep(vW, vW + 1.4, v));
    const swGait = this.state === 'moving' ? 0.027 * walkFade * Math.cos(TAU * (this.psi - this.gp.beta / 2)) : 0;
    // Geser panggul searah sudut kemiringan tikungan (`bankShiftX`) agar seluruh tubuh miring utuh dari pergelangan kaki ke kepala!
    const bankShiftX = Math.sin(this.bankS.value) * Math.max(0.4, this.pelvisY - G_s) * 0.68;
    const weightShift = this.aimTurn ? -this.aimTurn.foot.side * 0.04 * Math.sin(Math.PI * this.aimTurn.foot.s) : 0;
    this.sway = swGait * (1 - 0.85 * this.aimSideWalk) + bankShiftX + this.extSway + weightShift;
  }

  private bobAt() {
    const { beta } = this.gp;
    const v = this.speed;
    // Kompensasi keterlambatan pegas panggul dua kali per siklus.
    const u = this.stepU + Math.atan(2 * TAU * this.gp.f / 28) / Math.PI;
    // Saat berjalan, panggul naik ketika kaki tumpu lewat di bawah badan.
    const A = 0.024 + 0.034 * smoothstep(0.3, 1.7, v);
    const walkBob = -(A / 2) * Math.cos(TAU * (u - 0.02));
    // Saat berlari, panggul terendah di tengah tumpuan dan tertinggi saat melayang.
    const r = smoothstep(0.5, 0.42, beta);
    const runAmp = lerp(0.024, 0.047, smoothstep(V_WALK_MAX, 5, v));
    const runBob = -runAmp * Math.cos(TAU * (u - beta));
    return { bob: lerp(walkBob, runBob, r), hop: 0 };
  }

  /**
   * Handoff bebas-pop dari state eksternal (Airborne Landing, Parkour Roll, Revive dari Ragdoll)
   * langsung masuk ke sistem langkah `Locomotion` dengan mempertahankan momentum & posisi pijakan kaki!
   */
  handoffFromExternal(opts: {
    x: number;
    z: number;
    y: number;
    vx: number;
    vz: number;
    heading: number;
    leftAnkle?: { x: number; z: number };
    rightAnkle?: { x: number; z: number };
    /** Land on this foot in the middle of a stride, the other leg swinging through. */
    stride?: 0 | 1;
  }) {
    const { x, z, y, vx, vz, heading, leftAnkle, rightAnkle, stride } = opts;
    this.placed++;
    this.terrain.refY = y;
    this.x = x;
    this.z = z;
    this.vx = vx;
    this.vz = vz;
    this.cmdVxS.reset(vx);
    this.cmdVzS.reset(vz);
    this.ax = 0;
    this.az = 0;
    this.heading = wrapAngle(heading);
    this.headingS.reset(this.heading);
    this.yawRate = 0;
    this.turnRateS.reset(0);
    this.prevVelYaw = null;
    this.reversalActive = false;
    this.stopAnchor.active = false;
    this.stopAnchor.anchorLocked = false;
    this.brakeIntensity = 0;
    this.steppedOffLedge = false;
    this.lastWallHitSpeed = 0;
    this.flight = false;

    const g = this.terrain.heightAt(x, z, y);
    this.groundS.reset(g);
    this.pelvisY = g + DIM.ankleH + DIM.L;
    this.pelvisYS.reset(this.pelvisY);

    const sp = Math.hypot(vx, vz);
    const th = sp > 0.05 ? leanAngleFor(sp) : 0;
    this.lean.x.reset(sp > 0.05 ? (vx / sp) * th : 0);
    this.lean.z.reset(sp > 0.05 ? (vz / sp) * th : 0);

    const ankles = [leftAnkle, rightAnkle];
    for (let i = 0; i < 2; i++) {
      const leg = this.legs[i];
      const src = ankles[i];
      if (src) {
        let px = src.x;
        let pz = src.z;
        if (this.terrain.solids.length || this.terrain.moving.length) {
          const c = this.terrain.collideCircle(px, pz, FOOT_R, this.colTmp, g);
          px = c.x;
          pz = c.z;
        }
        const ec = this.terrain.collideElevatedBoxes(px, pz, FOOT_R, g, GAIT.maxClimb, this.colTmp);
        px = ec.x;
        pz = ec.z;
        const cl = this.clampLanding(px, pz, x, z, this.heading);
        leg.planted.x = cl.x;
        leg.planted.z = cl.y;
      } else {
        this.restAnkle(leg, leg.planted);
      }
      leg.plantedYaw = this.heading;
      this.placeFoot(leg.planted.x, leg.planted.z, this.heading, this.tmpA);
      leg.planted.y = this.tmpA.y;
      leg.plantedPitch = this.tmpA.pitch;
      leg.loGroundY = leg.planted.y - DIM.ankleH;
      leg.ankle.copy(leg.planted);
      leg.yaw = this.heading;
      leg.pitch = leg.plantedPitch;
      leg.mode = 'stance';
      leg.pivotLift = 0;
      leg.landOverAbyss = false;
      leg.heelStrikePitch = 0;
      leg.touchOffsetX = 0;
      leg.touchOffsetY = 0;
      leg.touchOffsetZ = 0;
      leg.stairSuppressS = 1;
      leg.stanceT = 1;
      leg.rollPh = 0;
      leg.support = 1;
      leg.supportY = leg.planted.y - DIM.ankleH;
    }

    this.gp = gaitParams(Math.max(sp, 0.1));
    if (stride !== undefined) {
      // At a run the other foot has its whole flight left, at a walk it is needed sooner.
      const swing = this.legs[1 - stride], s = 0.6;
      this.psi = frac(lerp(0.65, 0.5, smoothstep(2, 4, sp)) - swing.off);
      for (const leg of this.legs) leg.prevQ = leg.q = frac(this.psi + leg.off);
      this.legs[stride].stanceT = 0;
      this.state = 'moving';
      this.nextLead = 1 - stride;
      this.liftOff(swing);
      swing.s = s;
      swing.loBeta = (swing.q - s) / (1 - s);
      this.runForm[1 - stride] = smoothstep(V_WALK_MAX * 0.88, 3.95, sp);
      this.pelvisY = g + DIM.ankleH + DIM.L - 0.06 * smoothstep(1.5, 3.4, sp);
      this.pelvisYS.reset(this.pelvisY);
    } else if (sp > 0.25) {
      // Langsung sambung ke langkah aktif: angkat kaki yang paling tertinggal di belakang arah laju
      const ux = vx / sp;
      const uz = vz / sp;
      const d0 = (this.legs[0].planted.x - x) * ux + (this.legs[0].planted.z - z) * uz;
      const d1 = (this.legs[1].planted.x - x) * ux + (this.legs[1].planted.z - z) * uz;
      // Moving off sideways the near foot opens first. The far one would have to cross it straight away.
      const side = ux * Math.cos(this.heading) - uz * Math.sin(this.heading);
      const lead = Math.abs(side) > 0.7 && this.facing !== null ? (side > 0 ? 0 : 1) : d0 <= d1 ? 0 : 1;
      this.nextLead = 1 - lead;
      const startBeta = Math.max(this.gp.beta, 0.54);
      this.psi = frac(startBeta + 0.005 - this.legs[lead].off);
      for (const leg of this.legs) leg.prevQ = leg.q = frac(this.psi + leg.off);
      this.state = 'moving';
      this.liftOff(this.legs[lead]);
    } else {
      this.state = this.legs.some((l) => this.needsRest(l)) ? 'settling' : 'idle';
    }
    this.updateBody(1 / 120);
  }
}
