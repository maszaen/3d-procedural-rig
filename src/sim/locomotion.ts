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
 *     - Pada kecepatan jalan normal/sedang (≤ 2.66 m/s), impuls condong awal dibatasi sangat halus (~2°–4.5° total)
 *       sehingga karakter langsung melangkah tegak & natural tanpa menyentak bungkuk di awal.
 *     - Condong atletis (~12°–17°) hanya muncul progresif saat lari sprint cepat.
 *  3. Rem Otomatis Presisi di Target:
 *     - Kurva pengereman 2-tahap menghentikan karakter tepat di titik klik/waypoint (< 4 cm, 0 cm overshoot)
 *       dengan penguncian heading dekat target sehingga tidak pernah berputar-putar (orbiting).
 */
import * as THREE from 'three';
import { DIM } from './dims';
import { Terrain } from './terrain';
import { Spring, Spring2, clamp, lerp, smoothstep, wrapAngle, frac, TAU } from './mathx';
import type { NavSystem } from './nav';

export const G = 9.81;

export const GAIT = {
  /** Frekuensi siklus kaki maksimum saat jalan cepat (Hz, 1 siklus = 2 langkah; selaras ritme mocap manusia). */
  fMax: 1.28,
  /** Frekuensi minimum saat langkah santai (~0.72 Hz ≈ 86 SPM sesuai video mocap). */
  fMin: 0.72,
  /** Jarak (m) badan terdorong maju selama SATU kaki menapak & mendorong ke belakang. */
  travel: 0.93,
  /** Faktor duty saat jalan santai (~61% siklus menapak → double-support alami ~11%). */
  betaSlow: 0.61,
  betaMin: 0.28,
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

const LEAN_SS_MAX = 0.23; // ≈ 13.2° condong lari atletis proporsional (tegak alami, TIDAK bungkuk!)
const LEAN_MAX = 0.27;    // ≈ 15.5° batas condong maksimum

/** Radius tabrakan badan + kepala + ayunan bahu/tangan terhadap dinding padat (bebas tembus tembok!). */
export const BODY_R = 0.37;
/** Radius tapak kaki (> footLen 0.16m) agar ujung jari kaki TIDAK PERNAH masuk ke tapak dinding/platform tinggi! */
const FOOT_R = 0.185;

const A_ACCEL = 6.2;
const A_BRAKE = 10.5;
const A_PLAN = 2.4;
const ARRIVE_R = 0.045;
const K_VEL = 8.5;

export function leanAngleFor(speed: number) {
  const runFactor = smoothstep(V_WALK_MAX * 0.88, GAIT.maxSpeed, speed);
  const walkLean = (0.052 * speed) / Math.sqrt(G * GAIT.comH);
  const runLean = lerp(0.07, 0.21, runFactor);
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
    // Irama lari manusia atletis: ~1.30 Hz saat jog ringan → ~1.68 Hz di sprint penuh (~186 SPM pada 5.6 m/s,
    // langkah panjang terbuka ~1.8m/step, TIDAK "kaki ngebut" pendek-pendek!).
    f = lerp(GAIT.fMax, 1.68, smoothstep(V_WALK_MAX, GAIT.maxSpeed, v));
    beta = clamp((GAIT.travel * 1.3) / (v / f), GAIT.betaMin, 0.49);
  }
  return { f, lam: v / f, beta };
}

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

const FOOT_SPAN = DIM.footLen + DIM.heelBack;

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
  climbLean = new Spring(0);
  bankS = new Spring(0);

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

  /* state pengunci arah putar balik (mencegah flip-flop saat bolak-balik A ↔ D) */
  private reversalActive = false;
  private reversalDir: 1 | -1 = 1;

  /* perintah */
  cmd: Cmd = { mode: 'none' };
  faceYaw: number | null = null;
  vdx = 0;
  vdz = 0;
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
    if (m < 1e-6) this.cmd = { mode: 'none' };
    else {
      const k = Math.min(m, GAIT.maxSpeed) / m;
      this.cmd = { mode: 'vel', vx: vx * k, vz: vz * k };
    }
  }
  /** y = level lantai tujuan (mis. dari klik lantai 2); tidak diisi = lantai yang sama / tanah. */
  moveTo(x: number, z: number, speed: number, hold = false, y?: number) {
    // Target di dalam dinding padat digeser ke titik terdekat yang bisa dicapai (tidak mentok selamanya)
    if (this.terrain.solids.length) {
      const col = this.terrain.collideCircle(x, z, BODY_R + 0.04, this.colTmp, y ?? this.groundS.value);
      x = col.x;
      z = col.z;
    }
    // Jalur A* memutari dinding/masuk lewat pintu (tidak untuk drag langsung: hold = true)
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
  }
  stopCommand() {
    this.cmd = { mode: 'none' };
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

  private get effectiveFaceYaw(): number | null {
    if (this.faceYaw !== null) return this.faceYaw;
    if (this.pushLockYaw !== null && this.cmd.mode === 'none') return this.pushLockYaw;
    return null;
  }

  /** True hanya saat karakter sedang didorong pasif / dikunci arah hadap (strafe/mundur), BUKAN jalan/lari normal! */
  get isOmniPush(): boolean {
    return this.effectiveFaceYaw !== null;
  }

  /** y = level lantai tempat karakter ditaruh (lantai 2); default tanah. */
  reset(x: number, z: number, heading: number, y = 0) {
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
    this.lean.x.reset(0);
    this.lean.z.reset(0);
    this.climbLean.reset(0);
    this.bankS.reset(0);
    this.cmd = { mode: 'none' };
    this.path = null;
    this.faceYaw = null;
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
    const ref = this.groundS.value;
    const rawA = t.heightAt(x, z, ref);
    // Abaikan tinggi dinding platform vertikal (> ref + maxClimb) agar telapak kaki tidak pernah "nempel ke atap" saat badan di bawah!
    const hA = rawA - ref > GAIT.maxClimb + 0.06 ? ref : rawA;
    const rawH = t.heightAt(x - sy * DIM.heelBack, z - cy * DIM.heelBack, ref);
    const rawT = t.heightAt(x + sy * DIM.footLen, z + cy * DIM.footLen, ref);
    const hH = rawH - hA > GAIT.maxClimb ? hA : rawH;
    const hT = rawT - hA > GAIT.maxClimb ? hA : rawT;
    const d = hT - hH;
    const planar = Math.abs(hA - (hH + (d * DIM.heelBack) / FOOT_SPAN)) < 0.02;
    if (Math.abs(d) < 0.12 && planar) {
      out.pitch = clamp(Math.atan2(d, FOOT_SPAN), -0.26, 0.26);
      out.y = hA + DIM.ankleH;
    } else {
      out.pitch = 0;
      out.y = Math.max(hA, hH, hT) + DIM.ankleH;
    }
  }

  private restAnkle(leg: Leg, out: THREE.Vector3) {
    const off = leg.side * DIM.hipHalf;
    out.x = this.x + off * Math.cos(this.heading);
    out.z = this.z - off * Math.sin(this.heading);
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
    this.updateCommand();
    this.updateHeading(dt);
    this.updateDynamics(dt);
    this.updateGait(dt);
    this.updateBody(dt);
  }

  /** 1) Perintah → kecepatan target & sudut arah tujuan */
  private updateCommand() {
    const c = this.cmd;
    this.vdx = this.vdz = 0;
    this.rawWantYaw = null;

    if (c.mode === 'none' && Math.hypot(this.pushVx, this.pushVz) > 0.04) {
      this.vdx = this.pushVx;
      this.vdz = this.pushVz;
      return;
    }

    if (c.mode === 'vel') {
      this.vdx = c.vx;
      this.vdz = c.vz;
      if (Math.hypot(c.vx, c.vz) > 0.05) {
        this.rawWantYaw = Math.atan2(c.vx, c.vz);
      }
    } else if (c.mode === 'target') {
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
          const wp = p[this.pathIdx];
          const ax = wp.x - this.x;
          const az = wp.z - this.z;
          const dAim = Math.hypot(ax, az);
          const remain = dAim + this.pathTail(this.pathIdx);
          const vmax = Math.min(c.speed, Math.sqrt(2 * A_PLAN * remain), 3.2 * remain);
          this.vdx = (ax / Math.max(dAim, 1e-6)) * vmax;
          this.vdz = (az / Math.max(dAim, 1e-6)) * vmax;
          if (vmax > 0.08) this.rawWantYaw = Math.atan2(ax, az);
          return;
        }
        this.path = null;
      }
      const dx = c.tx - this.x;
      const dz = c.tz - this.z;
      const dist = Math.hypot(dx, dz);
      const overshot = !c.hold && dist < 0.35 && this.speed > 0.04 && this.vx * dx + this.vz * dz < 0;
      if (dist < ARRIVE_R || overshot) {
        if (!c.hold) {
          this.vx = 0;
          this.vz = 0;
          this.cmd = { mode: 'none' };
          const cb = this.onArrive;
          this.onArrive = null;
          if (cb) cb();
        }
      } else {
        const vmax = Math.min(c.speed, Math.sqrt(2 * A_PLAN * dist), 3.2 * dist);
        this.vdx = (dx / dist) * vmax;
        this.vdz = (dz / dist) * vmax;
        if (vmax > 0.08 && dist > 0.24) {
          this.rawWantYaw = Math.atan2(dx, dz);
        }
      }
    }
  }

  private updateHeading(dt: number) {
    const sp = this.speed;
    const rawCmdMag = Math.hypot(this.vdx, this.vdz);
    const effFace = this.effectiveFaceYaw;

    // Ukur laju belok lintasan aktual (path curvature rate) dari vektor kecepatan `(vx, vz)`
    let rawPathTurn = 0;
    if (sp > 0.55) {
      const curVelYaw = Math.atan2(this.vx, this.vz);
      if (this.prevVelYaw !== null && dt > 1e-5) {
        rawPathTurn = clamp(wrapAngle(curVelYaw - this.prevVelYaw) / dt, -9.5, 9.5);
      }
      this.prevVelYaw = curVelYaw;
    } else {
      this.prevVelYaw = null;
    }
    this.turnRateS.update(rawPathTurn, 14, dt);

    // Hanya banting balik arah ekstrem (> ~136°, mis. W kencang → klik S) yang menahan heading sambil ngerem kaki depan saat WASD;
    // pada navigasi waypoint sempit (`target`), tahan saat membalik tajam agar tidak menabrak kusen pintu!
    const revDotThresh = this.cmd.mode === 'target' ? -0.3 : -0.72;
    const reversingWhileFast =
      effFace === null &&
      sp > (this.cmd.mode === 'target' ? 1.65 : 1.85) &&
      rawCmdMag > 0.1 &&
      this.vx * this.vdx + this.vz * this.vdz < revDotThresh * sp * rawCmdMag;

    let want: number | null = null;
    if (effFace !== null) {
      want = effFace;
    } else if (reversingWhileFast) {
      want = Math.atan2(this.vx, this.vz);
    } else if (this.rawWantYaw !== null) {
      const runTrackW = this.reversalActive || this.cmd.mode === 'target' ? 0 : smoothstep(1.4, 2.8, sp);
      if (runTrackW > 0.01) {
        // Saat berlari & bermanuver ke kiri/kanan, jaga arah hadap panggul selaras vektor kecepatan aktual + sedikit
        // antisipasi (~14°–22°) ke arah tujuan agar kaki menapak di sepanjang busur tikungan (ZERO lari miring / silang kaki!)
        const velYaw = Math.atan2(this.vx, this.vz);
        const toCmd = wrapAngle(this.rawWantYaw - velYaw);
        if (Math.abs(toCmd) < 2.42) {
          const maxVelLead = lerp(0.65, 0.28, smoothstep(1.5, 5.2, sp));
          const curvedWant = wrapAngle(velYaw + clamp(toCmd, -maxVelLead, maxVelLead));
          want = wrapAngle(this.rawWantYaw + wrapAngle(curvedWant - this.rawWantYaw) * runTrackW);
        } else {
          want = this.rawWantYaw;
        }
      } else {
        want = this.rawWantYaw;
      }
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
        if (Math.abs(relCur) > 0.25 && Math.abs(relCur) < 2.88) {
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

      const omega = this.cmd.mode === 'target' ? 15.0 : 13.5;
      const maxLead =
        this.cmd.mode === 'target'
          ? lerp(1.28, 0.92, smoothstep(3.0, GAIT.maxSpeed, sp))
          : lerp(1.22, 0.85, smoothstep(2.5, GAIT.maxSpeed, sp));
      const tgt = prev + clamp(diff, -maxLead, maxLead);
      this.headingS.update(tgt, omega, dt);
    } else {
      this.reversalActive = false;
      this.headingS.update(prev, 14, dt);
    }

    this.heading = wrapAngle(this.headingS.value);
    this.yawRate = this.headingS.vel;

    // Banking sentripetal nyata dari kelengkungan lintasan aktual `v · ω_path / g` (miring mulus ke dalam tikungan!)
    const effOmega = 0.78 * this.turnRateS.value + 0.22 * clamp(this.yawRate, -6, 6);
    const rawBank = this.reversalActive
      ? 0
      : clamp(Math.atan((sp * effOmega) / G) * 0.62, -0.27, 0.27);
    this.bankS.update(rawBank * smoothstep(1.2, 3.0, sp), 11, dt);

    let cl = 0;
    if (sp > 0.2) {
      const dx = this.vx / sp;
      const dz = this.vz / sp;
      const hHere = this.terrain.heightAt(this.x, this.z, this.groundS.value);
      const hAhead = Math.max(
        this.terrain.heightAt(this.x + dx * 0.55, this.z + dz * 0.55, hHere),
        this.terrain.heightAt(this.x + dx * 0.95, this.z + dz * 0.95, hHere)
      );
      const dh = hAhead - hHere;
      if (dh <= GAIT.maxClimb + 0.05) {
        cl = Math.atan(clamp(dh / 0.95, -0.3, 0.55)) * 0.2 * smoothstep(0.25, 1.0, sp);
      }
    }
    this.climbLean.update(cl, 7, dt);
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
      } else if (this.cmd.mode === 'vel' && sp0 > 1.6) {
        // Saat bermanuver kiri/kanan sambil lari WASD (<= 135°), pertahankan momentum lari (~86%–100%) sepanjang busur sentripetal!
        const curveKeep = lerp(1.0, 0.86, smoothstep(0.35, 1.95, turnAngle));
        targetVx = cmdVx * curveKeep;
        targetVz = cmdVz * curveKeep;
        turnCarve = smoothstep(1.6, 3.6, sp0) * smoothstep(0.15, 0.85, turnAngle);
      } else {
        const cosAlign = Math.max(0, Math.cos(headErr));
        const alignGate = clamp(0.22 + 0.78 * cosAlign * Math.sqrt(cosAlign), 0.22, 1.0);
        targetVx = cmdVx * alignGate;
        targetVz = cmdVz * alignGate;
      }
    }

    const vdm = Math.hypot(targetVx, targetVz);
    let adx = (targetVx - vx) * K_VEL;
    let adz = (targetVz - vz) * K_VEL;

    if (rawCmdMag > 0.05 && this.effectiveFaceYaw === null && !reversingBrake) {
      const ux = cmdVx / rawCmdMag;
      const uz = cmdVz / rawCmdMag;
      const vPerpX = vx - (vx * ux + vz * uz) * ux;
      const vPerpZ = vz - (vx * ux + vz * uz) * uz;
      let linAx = adx - vPerpX * 7.5;
      let linAz = adz - vPerpZ * 7.5;
      if (turnCarve > 0.02 && sp0 > 1.2) {
        // Gaya belok sentripetal tegak lurus vektor kecepatan aktual `(vx, vz)` + dorongan tangensial:
        // memutar vektor kecepatan secara mulus tanpa membunuh laju lari menjadi jalan!
        const velYaw = Math.atan2(vx, vz);
        const cmdYaw = Math.atan2(cmdVx, cmdVz);
        const dYaw = wrapAngle(cmdYaw - velYaw);
        const aLatMax = 12.8;
        const maxTurnOmega = Math.min(5.4, aLatMax / Math.max(sp0, 1.5));
        const omegaTurn = clamp(dYaw * 6.8, -maxTurnOmega, maxTurnOmega);
        const uxV = vx / sp0;
        const uzV = vz / sp0;
        const aTang = clamp((vdm - sp0) * K_VEL, -A_BRAKE, A_ACCEL);
        const aCentX = uzV * sp0 * omegaTurn;
        const aCentZ = -uxV * sp0 * omegaTurn;
        const carveAx = uxV * aTang + aCentX;
        const carveAz = uzV * aTang + aCentZ;
        linAx = lerp(linAx, carveAx, turnCarve);
        linAz = lerp(linAz, carveAz, turnCarve);
      }
      adx = linAx;
      adz = linAz;
    }

    const dotAV = adx * vx + adz * vz;
    const braking = reversingBrake || vdm < 0.05 || (turnCarve < 0.15 && dotAV < -0.22 * sp0);
    const brakeDecel = lerp(A_BRAKE, 14.5, smoothstep(2.8, GAIT.maxSpeed, sp0));
    const aLim = braking ? brakeDecel : lerp(A_ACCEL, 13.4, turnCarve);
    const adm = Math.hypot(adx, adz);
    if (adm > aLim) {
      adx *= aLim / adm;
      adz *= aLim / adm;
    }

    // Intensitas ngerem kaki depan: HANYA saat user stop mendadak ATAU putar balik ~180° ketika kencang (BUKAN saat belok kiri/kanan!)
    let hardBrake = 0;
    if (sp0 > 1.8 && (reversingBrake || vdm < 0.25 * sp0)) {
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
    // - Jalan sedang: tegak (~1-2°).
    // - Lari kencang: condong maju.
    // - NGEREM DARI KENCANG (hardBrake > 0): condong KE BELAKANG melawan arah laju (-10°..-17°) menahan tumpuan kaki depan!
    let sx = 0;
    let sz = 0;
    if (sp0 > 0.05) {
      const th = leanAngleFor(sp0) * (1 - 0.85 * this.brakeIntensity);
      sx = (this.vx / sp0) * th;
      sz = (this.vz / sp0) * th;
    }
    // Condong akselerasi mengikuti kecepatan AKTUAL (bukan perintah) → tidak bungkuk mendadak di awal lari
    const sprintIntent = smoothstep(V_WALK_MAX, 5.8, sp0);
    const accelLeanScale = braking
      ? lerp(0.06, 0.3, smoothstep(2.0, 5.5, sp0))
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

    if ((vdm < 0.05 || hardBrake > 0.1) && this.vx * pvx + this.vz * pvz <= 0) {
      this.vx = this.vz = 0;
    }

    const s2 = this.speed;
    // Regulasi kecepatan puncak secara atletis di tangga:
    //  - Naik tangga curam: ~4.35 m/s agar menapaki anak tangga secara ritmis.
    //  - Turun tangga berundak (bukan tebing curam > maxClimb!): ~3.45 m/s agar setiap langkah menapak anak tangga nyata
    //    tanpa melayang melewati 4 anak tangga sekaligus atau jatuh berguling di tengah tangga!
    let effMaxSpd: number = GAIT.maxSpeed;
    if (s2 > 1.35) {
      const ux = this.vx / s2;
      const uz = this.vz / s2;
      const hHere = this.terrain.heightAt(this.x, this.z, this.groundS.value);
      const hAhead = this.terrain.heightAt(this.x + ux * 0.48, this.z + uz * 0.48, hHere);
      const climbAhead = hAhead - hHere;
      if (climbAhead > 0.08 && climbAhead <= GAIT.maxClimb + 0.05) {
        if (s2 > 2.2) effMaxSpd = lerp(GAIT.maxSpeed, 4.35, smoothstep(0.08, 0.36, climbAhead));
      } else {
        const h1 = this.terrain.heightAt(this.x + ux * 0.38, this.z + uz * 0.38, hHere);
        const h2 = this.terrain.heightAt(this.x + ux * 0.78, this.z + uz * 0.78, h1);
        const h3 = this.terrain.heightAt(this.x + ux * 1.18, this.z + uz * 1.18, h2);
        const d1 = hHere - h1;
        const d2 = h1 - h2;
        const d3 = h2 - h3;
        const totalDrop = hHere - h3;
        const stepDrops = (d1 > 0.06 ? 1 : 0) + (d2 > 0.06 ? 1 : 0) + (d3 > 0.06 ? 1 : 0);
        // Tangga turun bertingkat: penurunan bertahap di mana tiap segmen <= maxClimb (tebing 1.62m memiliki d > maxClimb sehingga TIDAK dibatasi!)
        const isStairDescent =
          d1 >= -0.02 &&
          d2 >= -0.02 &&
          d3 >= -0.02 &&
          d1 <= GAIT.maxClimb &&
          d2 <= GAIT.maxClimb &&
          d3 <= GAIT.maxClimb &&
          totalDrop > 0.2 &&
          stepDrops >= 2;
        if (isStairDescent) {
          const isRunningCmd = Math.hypot(cmdVx, cmdVz) > V_WALK_MAX + 0.3;
          const stairTargetSpd = isRunningCmd ? 2.48 : 1.56;
          effMaxSpd = lerp(s2, stairTargetSpd, smoothstep(0.18, 0.42, totalDrop));
        } else if (s2 > 2.2 && d1 > 0.12 && d1 <= GAIT.maxClimb && Math.abs(d2) < 0.05) {
          // Turun satu undakan platform kecil–sedang: jaga kecepatan terkendali sedikit agar kaki menapak mantap
          effMaxSpd = Math.min(effMaxSpd, lerp(GAIT.maxSpeed, 4.15, smoothstep(0.18, 0.5, d1)));
        }
      }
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

    // tinggi pijakan saat ini: bila titik pusat kebetulan di tepi anak tangga/lantai lain, pakai tumpuan kaki nyata
    const t = this.terrain;
    let h0 = t.heightAt(this.x, this.z, this.groundS.value);
    if (Math.abs(h0 - this.groundS.value) > GAIT.maxClimb) h0 = this.groundS.value;
    const nx = this.x + this.vx * dt;
    const nz = this.z + this.vz * dt;
    const canMoveTo = (tx: number, tz: number) => {
      const dh = t.heightAt(tx, tz, h0) - h0;
      if (dh > GAIT.maxClimb) return false; // dinding naik vertikal tetap memblokir
      if (!this.allowLedgeDrop && dh < -GAIT.maxClimb) return false;
      return true;
    };

    if (canMoveTo(nx, nz)) {
      this.x = nx;
      this.z = nz;
    } else if (canMoveTo(nx, this.z)) {
      this.x = nx;
      this.vz = 0;
    } else if (canMoveTo(this.x, nz)) {
      this.z = nz;
      this.vx = 0;
    } else {
      this.vx = this.vz = 0;
    }

    // 1) Sisi vertikal platform tinggi & tanjakan (> refY + maxClimb): dorong silinder badan/kepala agar TIDAK nembus dinding blok!
    {
      const elevCol = t.collideElevatedBoxes(this.x, this.z, BODY_R, h0, GAIT.maxClimb, this.colTmp);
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
    if (t.solids.length) {
      const col = t.collideCircle(this.x, this.z, BODY_R, this.colTmp, h0);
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
    // Saat sedang memivot / balik arah aktif, jaga irama di kisaran jalan sigap (~1.6 m/s → beta > 0.53)
    // agar selalu ada 1 kaki menapak stabil saat kecepatan badan masih rendah!
    const pivotFloor = vdm > 0.1 ? Math.min(vdm, V_WALK_MAX * 0.68) : 0;
    const vCadence = Math.max(v, pivotFloor);
    const baseGp = gaitParams(vCadence);
    // Saat menuruni tangga/undakan bertingkat (baik jalan maupun lari), sesuaikan irama `f` agar panjang 1 langkah
    // (`v / (2f)`) pas ~1 anak tangga (~0.42–0.56m), sehingga kaki belakang TIDAK PERNAH tertinggal jauh melayang di atas!
    let descGate = 0;
    if (v > 0.85) {
      const ux = this.vx / v;
      const uz = this.vz / v;
      const hBack = this.terrain.heightAt(this.x - ux * 0.28, this.z - uz * 0.28, this.groundS.value);
      const hHere = this.terrain.heightAt(this.x, this.z, hBack);
      const hAhead1 = this.terrain.heightAt(this.x + ux * 0.38, this.z + uz * 0.38, hHere);
      const hAhead2 = this.terrain.heightAt(this.x + ux * 0.78, this.z + uz * 0.78, hAhead1);
      const drop0 = hBack - hHere;
      const drop1 = hHere - hAhead1;
      const drop2 = hAhead1 - hAhead2;
      const maxSeg = Math.max(drop0, drop1, drop2);
      const minSeg = Math.min(drop0, drop1, drop2);
      const totDrop = Math.max(0, drop0) + Math.max(0, drop1) + Math.max(0, drop2);
      if (minSeg >= -0.02 && maxSeg <= GAIT.maxClimb && totDrop > 0.14) {
        descGate = smoothstep(0.14, 0.32, totDrop) * smoothstep(0.85, 1.45, v);
      }
    }
    if (descGate > 0.01) {
      const stairTargetF = clamp(v / 1.02, 1.42, 2.15);
      const effF = lerp(baseGp.f, Math.max(baseGp.f, stairTargetF), descGate);
      this.gp = {
        f: effF,
        beta: lerp(baseGp.beta, clamp(baseGp.beta, 0.5, 0.56), descGate),
        lam: vCadence / effF,
      };
    } else {
      this.gp = baseGp;
    }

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
      // Tetap di 'moving' selama ada perintah gerak aktif (pivot langsung melangkah keluar, ZERO jeda berdiri rapat!)
      if (v < 0.06 && vdm < 0.06) {
        this.state = 'settling';
      }
    }

    if (this.state === 'moving') this.runSchedule(dt);
    else this.runSettle(dt);

    for (const leg of this.legs) this.computeSupport(leg);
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
    const localX = (leg.planted.x - this.x) * cs - (leg.planted.z - this.z) * sn;
    const localZ = (leg.planted.x - this.x) * sn + (leg.planted.z - this.z) * cs;
    const sideX = leg.side * localX;
    // Biarkan posisi berdiri santai alami (sedikit selisih depan-belakang <= 13cm TIDAK perlu dihentak-rapatkan seperti robot tentara!)
    const crossedOrWide = sideX < DIM.hipHalf * 0.52 || sideX > DIM.hipHalf * 1.95;
    const tooStretchedZ = Math.abs(localZ) > 0.135;
    const twistedYaw = Math.abs(wrapAngle(this.heading - leg.plantedYaw)) > 0.28;
    return crossedOrWide || tooStretchedZ || twistedYaw;
  }

  /**
   * Memulai langkah secara instan & bebas silang kaki:
   * - Bila mulai berbelok ke samping (mis. tekan A atau D dari diam), angkat kaki SISI TERBUKA
   *   terlebih dahulu sehingga kaki tumpu memivot mulus dan kaki ayun langsung membuka langkah ke arah tujuan!
   * - Bila maju lurus, angkat kaki yang berada lebih di belakang.
   */
  private startMoving() {
    this.state = 'moving';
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

    if (!this.isFree(suppLeg) && suppLeg.mode === 'swing') {
      suppLeg.lo.copy(suppLeg.ankle);
      suppLeg.loYaw = suppLeg.yaw;
      suppLeg.loPitch = suppLeg.pitch;
      this.beginSettle(suppLeg);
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
    const maxHipTwist = 0.48; // ≈ 27.5° batas rotasi anatomis sendi panggul
    const yawDiff = wrapAngle(this.heading - leg.plantedYaw);
    let wantYaw = leg.plantedYaw;

    if (Math.abs(yawDiff) > maxHipTwist) {
      wantYaw = wrapAngle(this.heading - Math.sign(yawDiff) * maxHipTwist);
    } else if (Math.abs(this.yawRate) > 1.2 && Math.abs(yawDiff) > 0.08) {
      wantYaw = wrapAngle(leg.plantedYaw + yawDiff * Math.min(1, 9 * dt));
    }

    const rawStep = wrapAngle(wantYaw - leg.plantedYaw);
    const maxStep = 12.5 * dt; // batas kecepatan putar telapak mulus (anti lonjakan 1-tick)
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
    this.psi = frac(this.psi + f * dt);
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
          const strafeCrossed = effFace !== null && other.mode === 'stance' && leg.side * localX < 0.015;
          const spNow = this.speed;
          const alongVel =
            effFace !== null && spNow > 0.12
              ? ((leg.ankle.x - this.x) * this.vx + (leg.ankle.z - this.z) * this.vz) / spNow
              : localZ;
          const hUnderHipNow = this.terrain.heightAt(this.x, this.z, this.groundS.value);
          const legFloorY = leg.planted.y - DIM.ankleH;
          const onUpperStep =
            (other.mode === 'stance' && leg.planted.y - other.planted.y > 0.08) ||
            legFloorY > Math.min(this.groundS.value, hUnderHipNow) + 0.1;
          const otherReady = other.mode === 'stance' || other.s > 0.52;
          const upperStepLag = onUpperStep && otherReady && alongVel < -0.28 && distXZ > 0.3;
          if ((other.mode === 'stance' && alongVel < -0.44 && distXZ > 0.5) || upperStepLag || strafeCrossed) {
            emergencyRelease = true;
          }
        }

        if (leg.mode === 'stance' && ((q >= beta && !wrapped) || emergencyRelease)) this.liftOff(leg);
        // Akhiri swing HANYA saat fase q benar-benar membungkus 1.0 (wrapped), BUKAN saat beta membesar ketika mengerem sprint!
        if (leg.mode === 'swing' && wrapped) this.touchDown(leg);
        if (leg.mode === 'swing') {
          leg.pivotLift = 0;
          leg.s = clamp((q - leg.loBeta) / Math.max(0.08, 1 - leg.loBeta), 0, 1);
          const maxPlanS = 0.85;
          if (leg.s < maxPlanS) {
            const blend =
              leg.s < 0.22
                ? Math.min(1, 24 * dt)
                : Math.min(1, 16 * dt * (1 - smoothstep(0.52, 0.85, leg.s)));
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
    leg.mode = 'swing';
    leg.pivotLift = 0;
    leg.landOverAbyss = false;
    leg.loBeta = Math.min(leg.q, 0.92);
    leg.lo.copy(leg.ankle);
    // Simpan tinggi TANAH pijakan asal (sebelum tumit terangkat `evalStance`!) agar jalan/lari di tanah datar tahu `groundDrop === 0`!
    leg.loGroundY = leg.planted.y - DIM.ankleH;
    leg.loYaw = leg.yaw;
    leg.loPitch = leg.pitch;
    let rx = leg.lo.x - this.x;
    let rz = leg.lo.z - this.z;
    const otherG = this.legs[leg === this.legs[0] ? 1 : 0].planted.y - DIM.ankleH;
    const maxRelLo = leg.loGroundY > Math.min(this.groundS.value, otherG) + 0.07 ? 0.36 : 0.58;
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
    const dropFromUpper = leg.landOverAbyss ? 0 : leg.loGroundY - (leg.land.y - DIM.ankleH);
    if (dropFromUpper > 0.085) {
      // Pegas peredam proporsional alami saat mendarat di anak tangga/platform bawah (~2.5–6.5 cm)
      this.stepDownLandingDip = Math.max(this.stepDownLandingDip, clamp(dropFromUpper * 0.14, 0.02, 0.065));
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
    leg.touchOffsetX = clamp(prevX - leg.land.x, -0.6, 0.6);
    leg.touchOffsetY = clamp(prevY - leg.land.y, -0.6, 0.6);
    leg.touchOffsetZ = clamp(prevZ - leg.land.z, -0.6, 0.6);
    leg.ankle.set(leg.land.x + leg.touchOffsetX, leg.land.y + leg.touchOffsetY, leg.land.z + leg.touchOffsetZ);
    leg.yaw = leg.landYaw;
    leg.pitch = leg.landPitch;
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
    const tRem = ((1 - leg.s) * (1 - p.beta)) / p.f;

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
    const wantYaw = effFace ?? (reversingWhileFast ? Math.atan2(this.vx, this.vz) : this.rawWantYaw);

    const nSub = 4;
    const dtSub = tRem / nSub;
    let maxBrake = this.brakeIntensity;
    for (let k = 0; k < nSub; k++) {
      if (wantYaw !== null) {
        let dY = wrapAngle(wantYaw - simHead);
        if (this.reversalActive && !reversingWhileFast && dY * this.reversalDir < 0) dY += this.reversalDir * TAU;
        simHead = wrapAngle(simHead + clamp(dY, -8.5 * dtSub, 8.5 * dtSub));
      }
      const stepA = this.computeDesiredAccel(simVx, simVz, simHead, this.vdx, this.vdz);
      maxBrake = Math.max(maxBrake, stepA.hardBrake);
      const prevVx = simVx;
      const prevVz = simVz;
      simVx += stepA.ax * dtSub;
      simVz += stepA.az * dtSub;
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

    if (effFace !== null && (sp > 0.06 || vdm > 0.06)) {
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
      // Saat belok di kecepatan tinggi, dorong sedikit ke arah tujuan belokan agar kaki menjorok tegas ke arah belok!
      if (vdm > 0.5 && sp > 2.2) {
        const cmdDirX = this.vdx / vdm;
        const cmdDirZ = this.vdz / vdm;
        moveDirX = lerp(moveDirX, cmdDirX, 0.38);
        moveDirZ = lerp(moveDirZ, cmdDirZ, 0.38);
        const mm = Math.hypot(moveDirX, moveDirZ) || 1;
        moveDirX /= mm;
        moveDirZ /= mm;
      }
      dx = moveDirX;
      dz = moveDirZ;

      const alignToWant = wantYaw !== null ? Math.max(0.25, Math.cos(wrapAngle(wantYaw - predHeading))) : 1;
      // Jangkauan dari kecepatan prediksi NYATA saat mendarat (bukan kecepatan perintah) → tidak overstride di awal lari
      const anticipatedSpeed = vdm > 0.05 ? Math.min(lerp(endSpeed, vdm, 0.3), endSpeed + 0.5) : endSpeed * 0.35;
      const reachSpeed = anticipatedSpeed * alignToWant;
      const runBias = smoothstep(V_WALK_MAX * 0.85, GAIT.maxSpeed, sp);
      // Jalan (mocap suit): jangkauan heel-strike lurus bersih (~0.29m); Lari: mendarat atletis dekat di bawah CoM (~0.21m)!
      const frontFraction = lerp(0.35, 0.24, runBias);
      const maxReach = lerp(0.3, 0.22, runBias);
      const reach = Math.min(p.beta * (reachSpeed / p.f) * frontFraction, maxReach);

      // Jaga lebar jalur anatomi kiri/kanan (+ sedikit pelebaran kuda-kuda saat menikung kencang agar mantap & tidak berimpit)
      const turnBankAmt = clamp(Math.abs(this.bankS.value) / 0.22, 0, 1);
      const sideX = leg.side * DIM.hipHalf * (1 + 0.22 * turnBankAmt);
      rlx = sideX * cs + moveDirX * reach;
      rlz = -sideX * sn + moveDirZ * reach;
      const chkLocalX = rlx * cs - rlz * sn;
      if (leg.side > 0 && chkLocalX < DIM.hipHalf * 0.65) {
        const fix = DIM.hipHalf * 0.65 - chkLocalX;
        rlx += fix * cs;
        rlz -= fix * sn;
      } else if (leg.side < 0 && chkLocalX > -DIM.hipHalf * 0.65) {
        const fix = -DIM.hipHalf * 0.65 - chkLocalX;
        rlx += fix * cs;
        rlz -= fix * sn;
      }
    }

    const predHipX = this.x + dispX;
    const predHipZ = this.z + dispZ;
    let lx = predHipX + rlx;
    let lz = predHipZ + rlz;
    const effBlend = blend >= 0.999 ? 1 : maxBrake > 0.2 ? Math.max(blend, Math.min(1, 18 * dt)) : blend;

    const runCap = smoothstep(V_WALK_MAX * 0.85, GAIT.maxSpeed, Math.max(sp, vdm));
    const maxHipRad = maxBrake > 0.15 ? 0.42 : lerp(0.34, 0.36, runCap);
    const dxHip = lx - predHipX;
    const dzHip = lz - predHipZ;
    const dHip = Math.hypot(dxHip, dzHip);
    if (dHip > maxHipRad) {
      lx = predHipX + (dxHip / dHip) * maxHipRad;
      lz = predHipZ + (dzHip / dHip) * maxHipRad;
    }
    if (this.terrain.solids.length) {
      const col = this.terrain.collideCircle(lx, lz, FOOT_R, this.colTmp);
      lx = col.x;
      lz = col.z;
    }
    {
      const ecol = this.terrain.collideElevatedBoxes(lx, lz, FOOT_R, this.groundS.value, GAIT.maxClimb, this.colTmp);
      lx = ecol.x;
      lz = ecol.z;
    }
    const lyaw =
      effBlend >= 0.999 ? predHeading : wrapAngle(leg.landYaw + wrapAngle(predHeading - leg.landYaw) * effBlend);
    // jangan mendarat di atas tepi platform yang tidak terjangkau (dinding setinggi dada → dulu kaki "memanjat" lalu badan stuck)
    const cl = this.clampLanding(lx, lz, predHipX, predHipZ, lyaw);
    lx = cl.x;
    lz = cl.y;

    this.placeFoot(lx, lz, lyaw, this.tmpA);
    const refUpperY = Math.max(this.groundS.value, leg.loGroundY);
    let landGroundY = this.tmpA.y - DIM.ankleH;
    let totalDropToLand = refUpperY - landGroundY;

    // 3) Deteksi cerdas: Tangga Berundak vs Jurang/Tebing Curam!
    // Sampel dari titik lepas atas `(lo.x, lo.z)` -> `(this.x, this.z)` -> `(lx, lz)` agar tangga bertahap TIDAK PERNAH salah dianggap jurang!
    let isGradualStairs = false;
    if (totalDropToLand > 0.14) {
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
      if (isGradualStairs) {
        const otherLeg = leg === this.legs[0] ? this.legs[1] : this.legs[0];
        const hPredHip = this.terrain.heightAt(predHipX, predHipZ, prevSampleH);
        const refStepY =
          otherLeg.mode === 'stance' && !otherLeg.landOverAbyss
            ? Math.min(refUpperY, otherLeg.planted.y - DIM.ankleH + 0.02)
            : hPredHip;
        const maxSingleStepDrop = lerp(0.23, 0.26, runCap);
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
          this.placeFoot(lx, lz, lyaw, this.tmpA);
          landGroundY = this.tmpA.y - DIM.ankleH;
          totalDropToLand = refUpperY - landGroundY;
        }
      }
    }

    const actualStepDrop = leg.loGroundY - landGroundY;
    if (actualStepDrop > 0.08 && maxBrake < 0.2) {
      const maxDownReach = !isGradualStairs && totalDropToLand > this.ledgeDropThreshold ? 0.12 : lerp(0.17, 0.2, runCap);
      const rdx = lx - predHipX;
      const rdz = lz - predHipZ;
      const fwdProj = rdx * sn + rdz * cs;
      if (fwdProj > maxDownReach) {
        const trim = fwdProj - maxDownReach;
        lx -= sn * trim;
        lz -= cs * trim;
        const cl2 = this.clampLanding(lx, lz, predHipX, predHipZ, lyaw);
        lx = cl2.x;
        lz = cl2.y;
        this.placeFoot(lx, lz, lyaw, this.tmpA);
        landGroundY = this.tmpA.y - DIM.ankleH;
        totalDropToLand = refUpperY - landGroundY;
      }
    }

    // Haluskan KEDUA `land` dan `relLand` SESUDAH seluruh penjepitan (clamp/stair/brake) agar kaki ayun 0% teleport saat tombol berubah!
    const candRelX = lx - predHipX;
    const candRelZ = lz - predHipZ;
    leg.relLand.x = effBlend >= 0.999 ? candRelX : lerp(leg.relLand.x, candRelX, effBlend);
    leg.relLand.z = effBlend >= 0.999 ? candRelZ : lerp(leg.relLand.z, candRelZ, effBlend);
    leg.land.x = effBlend >= 0.999 ? lx : lerp(leg.land.x, lx, effBlend);
    leg.land.z = effBlend >= 0.999 ? lz : lerp(leg.land.z, lz, effBlend);
    leg.landYaw = lyaw;
    this.placeFoot(leg.land.x, leg.land.z, lyaw, this.tmpA);
    landGroundY = this.tmpA.y - DIM.ankleH;
    totalDropToLand = refUpperY - landGroundY;

    if (this.allowLedgeDrop && !isGradualStairs && totalDropToLand > this.ledgeDropThreshold) {
      // Melangkah melewati bibir tebing/platform tinggi (> ledgeDropThreshold): turunkan kaki alami ke bawah panggul (-24cm)
      // dengan lutut rileks (TIDAK PERNAH mengacung lurus ke depan di udara!)
      leg.landOverAbyss = true;
      leg.land.y = this.groundS.value + DIM.ankleH - 0.24;
      leg.landPitch = -0.22;
    } else {
      leg.landOverAbyss = false;
      leg.land.y = this.tmpA.y;
      const isDescending = actualStepDrop > 0.085;
      if (isDescending) {
        // Mendarat ball-of-foot / ujung kaki lebih dulu secara halus saat turun tangga & platform pendek-sedang
        const downPitch = -clamp(0.14 + actualStepDrop * 0.28, 0.14, 0.28);
        leg.landPitch = clamp(this.tmpA.pitch + downPitch, -0.34, 0.2);
      } else {
        const walkHeelStrike = 0.26 * smoothstep(0.25, 1.8, sp) * (1 - runCap) * (1 - maxBrake);
        const runStrikeLift = 0.12 * runCap * (1 - maxBrake);
        leg.landPitch = clamp(this.tmpA.pitch + brakeHeelDig + walkHeelStrike + runStrikeLift, -0.35, 0.48);
      }
    }
    this.planArc(leg, 0.055 + 0.015 * Math.min(sp, 3.0), dx, dz);
  }

  private planArc(leg: Leg, h0: number, dx: number, dz: number) {
    const landGroundY = leg.land.y - DIM.ankleH;
    const groundDrop = leg.loGroundY - landGroundY;
    if (groundDrop > 0.085) {
      leg.H = 0.028;
      return;
    }
    let H = Math.min(h0, 0.16);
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
    leg.H = Math.min(H, 0.25);
  }

  /**
   * Lintasan ayun siklik relatif-panggul dengan penguncian ruang-dunia mulus di ujung lepas & ujung darat:
   * - Di tanah datar (`|groundStepDiff| <= 0.095`): 100.000% IDENTIK BIT-DEMI-BIT dengan algoritma walk & run asli!
   * - HANYA saat meniti anak tangga nyata (`|groundStepDiff| > 0.095`): menyesuaikan busur melewati bibir anak tangga!
   */
  private evalSwing(leg: Leg, dt = 1 / 120) {
    const s = leg.s;
    const runRun = smoothstep(V_WALK_MAX * 0.85, GAIT.maxSpeed, this.speed) * (1 - this.brakeIntensity);

    const cs = Math.cos(this.heading);
    const sn = Math.sin(this.heading);

    const landG = leg.land.y - DIM.ankleH;
    const groundDrop = leg.landOverAbyss ? 0.16 : leg.loGroundY - landG;
    const groundStepDiff = Math.max(Math.abs(groundDrop), Math.abs(this.groundS.value - landG));
    const rawStairSuppress = groundStepDiff > 0.07 ? 1 - smoothstep(0.07, 0.18, groundStepDiff) : 1;
    leg.stairSuppressS = lerp(
      leg.stairSuppressS,
      rawStairSuppress,
      Math.min(1, (rawStairSuppress < leg.stairSuppressS ? 32 : 12) * dt)
    );
    const stairSuppress = leg.stairSuppressS;
    const kStepDown = smoothstep(0.075, 0.17, groundDrop);

    const eWalk = s * s * (3 - 2 * s);
    const eRun = smoothstep(0.14, 0.94, s);
    const e = lerp(eWalk, eRun, runRun * stairSuppress);
    const rearKickBack = -0.14 * runRun * stairSuppress * Math.sin(Math.PI * clamp(s / 0.52, 0, 1));
    let px = this.x + lerp(leg.relLo.x, leg.relLand.x, e) + sn * rearKickBack;
    let pz = this.z + lerp(leg.relLo.z, leg.relLand.z, e) + cs * rearKickBack;

    const lx = (px - this.x) * cs - (pz - this.z) * sn;
    const lz = (px - this.x) * sn + (pz - this.z) * cs;
    const minSide = DIM.hipHalf * 0.85;
    const safeLx = leg.side > 0 ? Math.max(minSide, lx) : Math.min(-minSide, lx);
    if (safeLx !== lx) {
      const blendMid = Math.sin(Math.PI * s);
      const corrLx = lerp(lx, safeLx, blendMid);
      px = this.x + corrLx * cs + lz * sn;
      pz = this.z - corrLx * sn + lz * cs;
    }

    const prevAnkX = leg.ankle.x;
    const prevAnkY = leg.ankle.y;
    const prevAnkZ = leg.ankle.z;
    const bLo = smoothstep(0, lerp(0.15, 0.08, kStepDown), s);
    const bLand = smoothstep(0.88, 1.0, s);
    leg.ankle.x = lerp(lerp(leg.lo.x, px, bLo), leg.land.x, bLand);
    leg.ankle.z = lerp(lerp(leg.lo.z, pz, bLo), leg.land.z, bLand);

    const curLz = (leg.ankle.x - this.x) * sn + (leg.ankle.z - this.z) * cs;
    const behindAmt = clamp((-curLz - 0.04) / 0.34, 0, 1);
    const rearButtKick = 0.24 * runRun * stairSuppress * behindAmt * Math.sin(Math.PI * clamp(s / 0.62, 0, 1));
    // Lipatan tumit awal-tengah ayunan jalan (mocap suit: lutut melipat mulus ~56°–60° saat kaki ayun melewati kaki tumpu!)
    const walkFoldArc = 0.042 * (1 - runRun) * stairSuppress * Math.sin(Math.PI * clamp(s / 0.62, 0, 1));
    // Knee-drive & heel-fold atletis saat berlari (mereda ke 0 sebelum s=1.0 agar mendarat mulus 0-pop!)
    const runRecoveryArc =
      0.19 *
      runRun *
      stairSuppress *
      Math.pow(Math.sin(Math.PI * clamp((s - 0.04) / 0.88, 0, 1)), 1.15);
    const clearArc =
      kStepDown > 0.01
        ? lerp(leg.H * Math.sin(Math.PI * s), leg.H * Math.sin(Math.PI * clamp(s / 0.56, 0, 1)), kStepDown)
        : leg.H * Math.sin(Math.PI * s);
    const vertProgress = lerp(s * s * (3 - 2 * s), smoothstep(0.03, 0.78, s), kStepDown);
    const hopScale = (1 - 0.9 * kStepDown) * smoothstep(0.0, 0.22, s) * (1 - smoothstep(0.76, 1.0, s));
    let desiredAnkleY =
      lerp(leg.lo.y, leg.land.y, vertProgress) +
      Math.max(clearArc + walkFoldArc, rearButtKick + runRecoveryArc) +
      this.hopY * hopScale;
    leg.yaw = leg.loYaw + wrapAngle(leg.landYaw - leg.loYaw) * smoothstep(0.08, 0.95, s);

    const stepDownAmt = groundDrop > 0.085 ? clamp((groundDrop - 0.08) / 0.26, 0, 1) : 0;
    const isMovingBack = this.isOmniPush && this.forwardSpeed < -0.15;
    const pushToeExtend =
      -0.28 * (1 - 0.5 * kStepDown) * smoothstep(0.2, 3.0, this.speed) * Math.sin(Math.PI * clamp(s / 0.52, 0, 1));
    const heelStrikeLift =
      stepDownAmt > 0.01 || isMovingBack
        ? -0.26 * Math.max(stepDownAmt, isMovingBack ? 0.65 : 0) * Math.sin(Math.PI * smoothstep(0.28, 0.96, s))
        : lerp(0.18, 0.14, runRun) * smoothstep(0.2, 2.2, this.speed) * Math.sin(Math.PI * smoothstep(0.56, 1, s));
    leg.pitch =
      leg.loPitch * (1 - smoothstep(0, 0.45, s)) +
      leg.landPitch * smoothstep(0.62, 1, s) +
      pushToeExtend +
      heelStrikeLift;

    // Jaminan bebas tembus lantai & bibir anak tangga (zero floor/nose penetration) dengan bevel halus melewati bibir atas!
    // Gunakan `swingRefY` (mencakup anak tangga tujuan `landG`) agar anak tangga tujuan tidak pernah dianggap tembok penghalang!
    const swingRefY = Math.max(this.groundS.value, leg.loGroundY, leg.land.y - DIM.ankleH);
    if (this.terrain.solids.length) {
      const c = this.terrain.collideCircle(leg.ankle.x, leg.ankle.z, FOOT_R, this.colTmp, swingRefY);
      leg.ankle.x = c.x;
      leg.ankle.z = c.z;
    }
    {
      const ec = this.terrain.collideElevatedBoxes(leg.ankle.x, leg.ankle.z, FOOT_R, swingRefY, GAIT.maxClimb, this.colTmp);
      leg.ankle.x = ec.x;
      leg.ankle.z = ec.z;
    }
    const sy = Math.sin(leg.yaw);
    const cy = Math.cos(leg.yaw);
    const refF = swingRefY;
    const capWall = (hVal: number) => (hVal - refF > GAIT.maxClimb + 0.06 ? this.groundS.value : hVal);
    const gAnk = capWall(this.terrain.heightAt(leg.ankle.x, leg.ankle.z, refF)) + DIM.ankleH;
    const gToe = capWall(this.terrain.heightAt(leg.ankle.x + sy * DIM.footLen, leg.ankle.z + cy * DIM.footLen, refF)) + DIM.ankleH;
    const gBack = capWall(this.terrain.heightAt(leg.ankle.x - sy * 0.055, leg.ankle.z - cy * 0.055, refF)) + DIM.ankleH;
    const spPitch = Math.sin(leg.pitch);
    const minByToe = gToe - spPitch * DIM.footLen;
    const noseBevel = 0.022 * kStepDown * (1 - smoothstep(0.45, 0.85, s));
    const backBlend = 1 - smoothstep(0.68, 0.96, s);
    const minByHeel = lerp(gAnk, Math.max(gAnk + noseBevel, gBack - 0.015), backBlend);
    const minAnkleY = Math.max(gAnk, minByToe, minByHeel);
    if (desiredAnkleY < minAnkleY) desiredAnkleY = minAnkleY;

    // Pembatas kecepatan 3D pergelangan kaki C¹ sejak s=0 (termasuk detik lepas landas `liftOff`):
    // mencegah teleportasi instan saat lepas landas atau saat jari kaki melintasi dinding anak tangga vertikal!
    {
      const maxRelHoriz = (6.4 + this.speed * 1.25) * dt;
      const baseX = prevAnkX + this.vx * dt;
      const baseZ = prevAnkZ + this.vz * dt;
      const rdx = leg.ankle.x - baseX;
      const rdz = leg.ankle.z - baseZ;
      const rdm = Math.hypot(rdx, rdz);
      if (rdm > maxRelHoriz) {
        leg.ankle.x = baseX + (rdx / rdm) * maxRelHoriz;
        leg.ankle.z = baseZ + (rdz / rdm) * maxRelHoriz;
      }
      const stairSlow = lerp(1, 0.78, 1 - stairSuppress);
      const maxUpRate = 5.0 * stairSlow;
      const maxDownRate = kStepDown > 0.15 ? 6.6 : 5.0 * stairSlow;
      desiredAnkleY = clamp(desiredAnkleY, prevAnkY - maxDownRate * dt, prevAnkY + maxUpRate * dt);
    }
    leg.ankle.y = desiredAnkleY;
  }

  private evalStance(leg: Leg, q: number, beta: number, dt = 1 / 120) {
    // Angkatan tumit (heel-off) dikemudikan langsung oleh GEOMETRI posisi kaki di belakang pinggul (-localZ) + fase akhir q!
    // Ini menjaga pergelangan belakang naik (+11cm) saat kaki mendorong ke belakang sehingga panggul tetap TINGGI dan lutut depan LURUS TEGAK (tidak jongkok!).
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

    const geomRoll = smoothstep(0.06, 0.38, trailDist) * smoothstep(0.06, 0.55, sp);
    const phaseRoll = smoothstep(beta * 0.6, beta, q) * smoothstep(0.08, 0.7, this.speed);
    const m = Math.max(geomRoll, phaseRoll);
    let pushMax = lerp(0.62, 0.76, smoothstep(V_WALK_MAX * 0.85, GAIT.maxSpeed, this.speed));
    // Batasi angkatan tumit kaki tumpu atas baik saat kaki lain sedang melayang menuju anak tangga bawah MAUPUN setelah menapak di bawah!
    // (Tanpa ketergantungan diskontinu `otherLeg.mode === 'swing'` agar 0% sentakan saat kaki bawah mendarat!)
    const otherLeg = leg === this.legs[0] ? this.legs[1] : this.legs[0];
    if (!otherLeg.landOverAbyss) {
      const otherFloorY =
        otherLeg.mode === 'stance' ? otherLeg.planted.y - DIM.ankleH : otherLeg.land.y - DIM.ankleH;
      const otherDrop = (leg.planted.y - DIM.ankleH) - otherFloorY;
      if (otherDrop > 0.08) {
        pushMax = Math.min(pushMax, lerp(0.48, 0.22, smoothstep(0.08, 0.34, otherDrop)));
      }
    }
    // Batasi guliran pergelangan ke depan bila tepat di depan jari kaki ada dinding anak tangga vertikal
    const hToeAhead = this.terrain.heightAt(
      leg.planted.x + sy * (DIM.footLen + 0.04),
      leg.planted.z + cy * (DIM.footLen + 0.04)
    );
    if (hToeAhead - (leg.planted.y - DIM.ankleH) > 0.06) {
      pushMax = Math.min(pushMax, 0.28);
    }
    const targetPh = Math.max(pushMax * m, leg.pivotLift);
    leg.rollPh = lerp(leg.rollPh, targetPh, Math.min(1, 20 * dt));
    const ph = leg.rollPh;
    // Rocker 1 (Heel-Strike -> Foot-Flat) & peluruhan offset pendaratan C¹ mulus
    const strikeDecay = leg.heelStrikePitch * Math.exp(-18 * leg.stanceT);
    const offDecay = Math.exp(-18 * leg.stanceT);

    leg.ankle.x = leg.planted.x + sy * DIM.footLen * (1 - Math.cos(ph)) + leg.touchOffsetX * offDecay;
    leg.ankle.z = leg.planted.z + cy * DIM.footLen * (1 - Math.cos(ph)) + leg.touchOffsetZ * offDecay;
    leg.ankle.y = leg.planted.y + DIM.footLen * Math.sin(ph) + leg.touchOffsetY * offDecay;
    leg.yaw = leg.plantedYaw;
    leg.pitch = leg.plantedPitch + strikeDecay - ph;
  }

  /**
   * Kaki tidak boleh mendarat di permukaan yang beda tingginya dari tumpuan saat ini > maxClimb
   * (tepi platform terlalu tinggi = dinding, tepi terlalu rendah = jurang). Bila titik (lx,lz) tidak terjangkau,
   * titik digeser mundur sepanjang garis badan→kaki sampai tepat sebelum tepi (dengan cek tumit & ujung telapak).
   */
  private clampLanding(lx: number, lz: number, bx: number, bz: number, yaw: number) {
    const ref = this.groundS.value;
    const ok = (x: number, z: number) => {
      this.placeFoot(x, z, yaw, this.tmpA);
      const dh = this.tmpA.y - DIM.ankleH - ref;
      if (dh > GAIT.maxClimb) return false;
      if (!this.allowLedgeDrop && dh < -GAIT.maxClimb) return false;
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

  private beginSettle(leg: Leg) {
    leg.mode = 'settle';
    leg.settleT = 0;
    leg.landOverAbyss = false;
    leg.loGroundY = leg.lo.y - DIM.ankleH;
    const r = new THREE.Vector3();
    this.restAnkle(leg, r);
    const cr = this.clampLanding(r.x, r.z, this.x, this.z, this.heading);
    r.x = cr.x;
    r.z = cr.y;
    leg.land.x = r.x;
    leg.land.z = r.z;
    leg.relLo.x = leg.lo.x - this.x;
    leg.relLo.z = leg.lo.z - this.z;
    leg.relLand.x = r.x - this.x;
    leg.relLand.z = r.z - this.z;
    leg.landYaw = this.heading;
    this.placeFoot(r.x, r.z, this.heading, this.tmpA);
    leg.land.y = this.tmpA.y;
    leg.landPitch = this.tmpA.pitch;
    leg.s = 0;
    this.planArc(leg, 0.04, Math.sin(this.heading), Math.cos(this.heading));
  }
  private advanceSettle(leg: Leg, dt: number) {
    leg.settleT += dt;
    const stepSpan = Math.hypot(leg.relLo.x - leg.relLand.x, leg.relLo.z - leg.relLand.z);
    const settleDur = clamp(0.19 + 0.32 * stepSpan, 0.19, 0.3);
    leg.s = clamp(leg.settleT / settleDur, 0, 1);
    this.evalSwing(leg, dt);
    if (leg.s >= 1) this.touchDown(leg);
  }
  private runSettle(dt: number) {
    const [a, b] = this.legs;
    for (const leg of this.legs) {
      if (this.isFree(leg)) continue;
      if (leg.mode === 'swing') {
        leg.lo.copy(leg.ankle);
        leg.loYaw = leg.yaw;
        leg.loPitch = leg.pitch;
        this.beginSettle(leg);
      }
    }
    const anySettling = a.mode === 'settle' || b.mode === 'settle';
    if (!anySettling) {
      for (const leg of this.legs) {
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
    if (leg.mode === 'stance') {
      if (this.state === 'moving') {
        const snH = Math.sin(this.heading);
        const csH = Math.cos(this.heading);
        const localZ = (leg.planted.x - this.x) * snH + (leg.planted.z - this.z) * csH;
        const rearFade = 1 - smoothstep(0.28, 0.46, -localZ);
        const phaseFade = 1 - smoothstep(this.gp.beta - 0.16, this.gp.beta, leg.q);
        w = Math.min(rearFade, phaseFade);
      }
      y = leg.planted.y - DIM.ankleH;
    } else {
      const stepDrop = leg.loGroundY - (leg.land.y - DIM.ankleH);
      if (leg.mode === 'swing' && stepDrop > 0.085) {
        // Saat menuruni anak tangga/platform, pindahkan bobot ke pijakan bawah secara bertahap sejak s=0.35..1.0
        w = smoothstep(0.35, 1.0, leg.s) * 0.78;
      } else {
        w = leg.mode === 'swing' ? smoothstep(0.4, 1, leg.s) : 0.15 + 0.85 * Math.abs(2 * leg.s - 1);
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

  /* ───────── 5) TINGGI BADAN TEGAK ALAMI & 100% C¹ MULUS BEBAS LONJAKAN 1-TICK ───────── */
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
    const rawHere = this.terrain.heightAt(this.x, this.z, Math.max(this.groundS.value, gT));
    if (rawHere > gT && rawHere - this.groundS.value <= GAIT.maxClimb + 0.08) {
      gT = Math.max(gT, rawHere - 0.16);
    }
    const elevDiff = Math.abs(gT - this.groundS.value);
    const isSteppingDown = gT < this.groundS.value - 0.04;
    const gOmega = elevDiff > 0.05 ? lerp(11, isSteppingDown ? 24 : 26, smoothstep(0.05, 0.24, elevDiff)) : 11;
    const G_s = this.groundS.update(gT, gOmega, dt);

    const vW = V_WALK_MAX;
    const runFactor = smoothstep(vW * 0.85, GAIT.maxSpeed, v);
    // Saat turun tangga/platform:
    //  - Lutut kaki tumpu atas mulai menekuk progresif mulus sejak awal ayunan (`s = 0.08..0.88`) agar panggul meluncur
    //    sejajar kemiringan tangga (lutut penyangga selalu memiliki bantalan ~18°–45°, ZERO lurus kaku 6° yang menyentak!).
    let targetStepDownSquat = this.stepDownLandingDip;
    let walkLoadingYield = 0;
    let activeStepSlope = 0;
    for (const leg of this.legs) {
      if (leg.mode === 'swing' && !leg.landOverAbyss) {
        const landG = leg.land.y - DIM.ankleH;
        const trueDrop = leg.loGroundY - landG;
        if (trueDrop > 0.085) {
          const unsettledDrop = clamp(G_s - landG - 0.02, 0, Math.min(trueDrop, 0.44));
          const preLower = unsettledDrop * 0.86 * smoothstep(0.08, 0.88, leg.s);
          targetStepDownSquat = Math.max(targetStepDownSquat, preLower);
          activeStepSlope = Math.max(activeStepSlope, clamp(trueDrop / 0.22, 0, 1));
        } else if (landG - leg.loGroundY > 0.085) {
          activeStepSlope = Math.max(activeStepSlope, clamp((landG - leg.loGroundY) / 0.22, 0, 0.75));
        }
      } else if (leg.mode === 'stance' && this.state === 'moving' && !leg.landOverAbyss) {
        // Loading-response cushion lembut setelah heel-strike (mocap suit: lutut meredam ~12° lalu kembali tegak di mid-stance!)
        const yieldWindow = Math.sin(Math.PI * clamp((leg.stanceT - 0.02) / 0.2, 0, 1));
        walkLoadingYield = Math.max(walkLoadingYield, 0.013 * yieldWindow * (1 - 0.7 * runFactor));
      }
    }
    if (isSteppingDown || Math.abs(gT - G_s) > 0.045) {
      activeStepSlope = Math.max(activeStepSlope, smoothstep(0.035, 0.16, Math.abs(gT - G_s)));
    }
    this.stepDownSquatS = targetStepDownSquat > 0.001 || this.stepDownSquatS > 0.001
      ? lerp(this.stepDownSquatS, targetStepDownSquat, Math.min(1, 16 * dt))
      : 0;
    const stepDownSquat = this.stepDownSquatS;
    const stepDownGate = clamp(Math.max(activeStepSlope, stepDownSquat / 0.055), 0, 1);
    const brakeCrouch = 0.04 * this.brakeIntensity;
    const moveF = this.state === 'moving' ? smoothstep(0.05, 0.4, v) : 0;
    const naturalHipDrop = (0.004 * smoothstep(0.1, vW, v) + 0.012 * runFactor) * moveF + walkLoadingYield * moveF;
    const h0 = DIM.L * (1 - brakeCrouch) - naturalHipDrop - stepDownSquat;

    const { bob, hop } = this.bobAt();
    this.bob = bob * moveF * (1 - 0.55 * stepDownGate);
    this.hopY = hop * moveF * (1 - 0.9 * stepDownGate);

    let y = G_s + DIM.ankleH + h0 + this.bob + this.hopY;

    // Izinkan kaki tumpu memanjang alami di tanah datar (~6°–9° seperti video mocap),
    // namun beri bantalan lutut atletis (~18°–22°) saat meniti/menuruni tangga & platform agar 0% sentakan lutut lurus!
    const flatSoftRatio = lerp(0.9996, lerp(0.9982, 0.994, runFactor), moveF);
    const softRatio = lerp(flatSoftRatio, 0.985, stepDownGate * moveF);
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
      } else if (leg.mode === 'swing' && leg.loGroundY - (leg.land.y - DIM.ankleH) > 0.08 && leg.s > 0.65) {
        const downDrop = leg.loGroundY - (leg.land.y - DIM.ankleH);
        kClamp = smoothstep(0.08, 0.16, downDrop) * smoothstep(0.65, 1.0, leg.s) * 0.85;
      } else {
        continue;
      }
      const hx = this.x + (leg.side * DIM.hipHalf + this.sway) * cs;
      const hz = this.z - (leg.side * DIM.hipHalf + this.sway) * sn;
      const d = Math.min(Math.hypot(leg.ankle.x - hx, leg.ankle.z - hz), 0.96 * DIM.L);
      const yMax = leg.ankle.y + Math.sqrt(Math.max(0.04, lmax * lmax - d * d));
      if (y > yMax) y = lerp(y, yMax, kClamp);
    }
    const yMin = Math.min(this.terrain.heightAt(this.x, this.z, G_s), G_s) + DIM.ankleH + 0.44;
    if (y < yMin) y = yMin;

    // Pegas kritis C¹ (`omega = 30`) pada `pelvisY`: menjamin kecepatan & posisi vertikal panggul 100% mulus di segala kondisi!
    this.pelvisY = Math.max(yMin, this.pelvisYS.update(y, 30, dt));

    const walkFade = smoothstep(0.15, 0.9, v) * (1 - 0.65 * smoothstep(vW, vW + 1.5, v));
    const swGait = this.state === 'moving' ? 0.022 * walkFade * Math.cos(TAU * (this.psi - this.gp.beta / 2)) : 0;
    this.sway = swGait + this.extSway;
  }

  private bobAt() {
    const { f, beta } = this.gp;
    const v = this.speed;
    const u = this.stepU;
    // Osilasi vertikal mocap: terendah di heel-strike (u ≈ 0), tertinggi di mid-stance (u ≈ 0.5), peak-to-peak ~3.8 cm
    const A = 0.024 + 0.014 * smoothstep(0.3, 2.1, v);
    const walkBob = -(A / 2) * Math.cos(TAU * (u - 0.02));
    const r = smoothstep(0.5, 0.43, beta);
    let runBob = 0;
    let hop = 0;
    if (r > 0) {
      const c = Math.min(1, 2 * beta);
      if (u < c) runBob = -0.044 * Math.sin((Math.PI * u) / c);
      else {
        const tf = (1 - c) / (2 * f);
        const hh = (GAIT.hopGain * G * tf * tf) / 8;
        const w = (u - c) / (1 - c);
        hop = 4 * hh * w * (1 - w);
      }
    }
    return { bob: lerp(walkBob, runBob, r), hop: hop * r };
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
  }) {
    const { x, z, y, vx, vz, heading, leftAnkle, rightAnkle } = opts;
    this.terrain.refY = y;
    this.x = x;
    this.z = z;
    this.vx = vx;
    this.vz = vz;
    this.ax = 0;
    this.az = 0;
    this.heading = wrapAngle(heading);
    this.headingS.reset(this.heading);
    this.yawRate = 0;
    this.turnRateS.reset(0);
    this.prevVelYaw = null;
    this.reversalActive = false;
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
        if (this.terrain.solids.length) {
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
      leg.support = 1;
      leg.supportY = leg.planted.y - DIM.ankleH;
    }

    this.gp = gaitParams(Math.max(sp, 0.1));
    if (sp > 0.25) {
      // Langsung sambung ke langkah aktif: angkat kaki yang paling tertinggal di belakang arah laju
      const ux = vx / sp;
      const uz = vz / sp;
      const d0 = (this.legs[0].planted.x - x) * ux + (this.legs[0].planted.z - z) * uz;
      const d1 = (this.legs[1].planted.x - x) * ux + (this.legs[1].planted.z - z) * uz;
      const lead = d0 <= d1 ? 0 : 1;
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
