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
  /** Frekuensi siklus kaki maksimum (Hz, 1 siklus = 2 langkah). */
  fMax: 1.88,
  /** Frekuensi minimum saat langkah pelan. */
  fMin: 0.85,
  /** Jarak (m) badan terdorong maju selama SATU kaki menapak & mendorong ke belakang. */
  travel: 0.72,
  /** Faktor duty saat jalan santai (63% siklus menapak → dorongan kaki belakang penuh). */
  betaSlow: 0.63,
  betaMin: 0.22,
  /** Tinggi pusat massa referensi untuk bilangan Froude. */
  comH: 1.05,
  /** Pengali tinggi lompatan fase terbang saat lari (agar panggul tinggi & kaki depan menjulur lurus!). */
  hopGain: 2.0,
  maxSpeed: 7.5,
  /** Batas kenaikan (m) per langkah; lebih tinggi dianggap dinding vertikal. */
  maxClimb: 0.55,
} as const;

/** Kecepatan jalan maksimum (~2.46 m/s). Di atas ini β < 0.5 → lari dengan fase terbang (micro-hop). */
export const V_WALK_MAX = GAIT.fMax * (GAIT.travel / 0.5);

const LEAN_SS_MAX = 0.27; // ≈ 15.5° condong atletis proporsional (TIDAK bungkuk!)
const LEAN_MAX = 0.31;    // ≈ 17.8° batas condong maksimum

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
  const runFactor = smoothstep(V_WALK_MAX * 0.9, GAIT.maxSpeed, speed);
  const walkLean = (0.04 * speed) / Math.sqrt(G * GAIT.comH);
  const runLean = lerp(0.05, 0.26, runFactor);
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
    beta = GAIT.betaSlow - (GAIT.betaSlow - 0.5) * smoothstep(0.18 * V_WALK_MAX, V_WALK_MAX, v);
    const lamNat = Math.min(GAIT.travel / beta, 0.38 + 0.48 * v);
    f = clamp(v / Math.max(lamNat, 1e-4), GAIT.fMin, GAIT.fMax);
  } else {
    // Saat berlari cepat hingga 7.5 m/s, frekuensi langkah meningkat alami (1.88 Hz → 2.48 Hz ≈ 5 langkah/dtk)
    // sehingga panjang langkah tetap atletis (~1.5m/langkah) dan tidak melayang raksasa!
    // Lari cepat = LOMPATAN: frekuensi langkah TURUN (1.88 → 1.40 Hz) sehingga tiap langkah jauh (hingga ~2.4 m)
    // dengan fase terbang panjang, bukan langkah kecil-kecil cepat.
    // Turun cepat ke 1.4 Hz (2.8 langkah/dtk) sudah di 4.0 m/s, agar jogging tidak terlihat "kaki ngebut".
    f = lerp(GAIT.fMax, 1.4, smoothstep(V_WALK_MAX, 4.0, v));
    beta = clamp(GAIT.travel / (v / f), 0.13, 0.5);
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

  /* tinggi badan */
  groundS = new Spring(0);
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
      this.stepDownLandingDip *= Math.exp(-12 * dt);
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
    // Bila sedang lari kencang (> 1.65 m/s) lalu user banting arah berlawanan (mis. W kencang → klik S):
    // JANGAN langsung putar badan membelakangi laju! Tetap hadap arah laju sambil NGEREM KAKI DI DEPAN dulu sampai melambat!
    const effFace = this.effectiveFaceYaw;
    const reversingWhileFast =
      effFace === null &&
      sp > 1.65 &&
      rawCmdMag > 0.1 &&
      this.vx * this.vdx + this.vz * this.vdz < -0.3 * sp * rawCmdMag;

    let want: number | null = null;
    if (effFace !== null) want = effFace;
    else if (reversingWhileFast) want = Math.atan2(this.vx, this.vz);
    else if (this.rawWantYaw !== null) want = this.rawWantYaw;
    else if (sp > 0.25) want = Math.atan2(this.vx, this.vz);

    const prev = this.headingS.value;
    if (want !== null) {
      const cur = wrapAngle(prev);
      let diff = wrapAngle(want - cur);

      if (!this.reversalActive && Math.abs(diff) > 2.27) {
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
      } else if (this.reversalActive && Math.abs(diff) < 0.85) {
        this.reversalActive = false;
      }

      if (this.reversalActive && diff * this.reversalDir < 0) {
        diff += this.reversalDir * TAU;
      }

      const omega = 15.0;
      const maxLead = lerp(1.28, 0.92, smoothstep(3.0, GAIT.maxSpeed, sp));
      const tgt = prev + clamp(diff, -maxLead, maxLead);
      this.headingS.update(tgt, omega, dt);
    } else {
      this.reversalActive = false;
      this.headingS.update(prev, 14, dt);
    }

    this.heading = wrapAngle(this.headingS.value);
    this.yawRate = this.headingS.vel;

    // Banking sentripetal nyata saat menikung di kecepatan tinggi (condong ke dalam tikungan hingga ~17°)
    const rawBank = this.reversalActive
      ? 0
      : clamp(Math.atan((sp * this.yawRate) / G) * 0.52, -0.3, 0.3);
    this.bankS.update(rawBank * smoothstep(1.1, 3.2, sp), 12, dt);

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

    if (rawCmdMag > 0.05 && this.effectiveFaceYaw === null) {
      const ux = cmdVx / rawCmdMag;
      const uz = cmdVz / rawCmdMag;
      const vParallel = vx * ux + vz * uz;
      const cmdYaw = Math.atan2(cmdVx, cmdVz);
      const yawErr = Math.abs(wrapAngle(cmdYaw - heading));

      if (vParallel < -0.12 && sp0 > 0.3) {
        // Momentum masih berlawanan arah perintah: REM PENUH sampai berhenti dulu!
        targetVx = 0;
        targetVz = 0;
        reversingBrake = true;
      } else {
        const cosAlign = Math.max(0, Math.cos(yawErr));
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
      adx -= vPerpX * 7.5;
      adz -= vPerpZ * 7.5;
    }

    const dotAV = adx * vx + adz * vz;
    const braking = vdm < 0.05 || dotAV < -0.15 * sp0;
    const brakeDecel = lerp(A_BRAKE, 14.5, smoothstep(2.8, GAIT.maxSpeed, sp0));
    const aLim = braking ? brakeDecel : A_ACCEL;
    const adm = Math.hypot(adx, adz);
    if (adm > aLim) {
      adx *= aLim / adm;
      adz *= aLim / adm;
    }

    // Intensitas ngerem kaki depan: proporsional kecepatan saat user stop mendadak ATAU banting balik arah (W → S) ketika kencang!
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
    // Saat berlari menanjak tangga curam (kenaikan > 8cm dalam 0.48m ke depan), batasi kecepatan puncak secara atletis (~4.3 m/s)
    // supaya langkah kaki menapaki anak tangga secara ritmis (bukan lompatan datar 7.5 m/s yang meloncati 4 anak tangga sekaligus!).
    let effMaxSpd: number = GAIT.maxSpeed;
    if (s2 > 2.6) {
      const ux = this.vx / s2;
      const uz = this.vz / s2;
      const hHere = this.terrain.heightAt(this.x, this.z, this.groundS.value);
      const hAhead = this.terrain.heightAt(this.x + ux * 0.48, this.z + uz * 0.48, hHere);
      const climbAhead = hAhead - hHere;
      if (climbAhead > 0.08 && climbAhead <= GAIT.maxClimb + 0.05) {
        effMaxSpd = lerp(GAIT.maxSpeed, 4.35, smoothstep(0.08, 0.36, climbAhead));
      }
    }
    if (s2 > effMaxSpd) {
      const targetSpd = lerp(s2, effMaxSpd, Math.min(1, 14 * dt));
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
    // Membandingkan terhadap kaki tumpu terendah aktif (`refSupportY`) mencegah false-fall saat turun prosotan → tangga!
    if (this.allowLedgeDrop) {
      let refSupportY = this.groundS.value;
      for (const leg of this.legs) {
        if (leg.mode === 'stance' && Math.hypot(leg.planted.x - this.x, leg.planted.z - this.z) < 0.45) {
          refSupportY = Math.min(refSupportY, leg.planted.y - DIM.ankleH);
        }
      }
      const R_DISC = 0.14;
      const maxDiscGround = Math.max(
        t.heightAt(this.x, this.z, refSupportY),
        t.heightAt(this.x + R_DISC, this.z, refSupportY),
        t.heightAt(this.x - R_DISC, this.z, refSupportY),
        t.heightAt(this.x, this.z + R_DISC, refSupportY),
        t.heightAt(this.x, this.z - R_DISC, refSupportY)
      );
      const dropBelowSupport = refSupportY - maxDiscGround;
      if (dropBelowSupport > this.ledgeDropThreshold) {
        const sn = Math.sin(this.heading);
        const cs = Math.cos(this.heading);
        const groundSlightlyBack = t.heightAt(this.x - sn * 0.12, this.z - cs * 0.12, refSupportY);
        if (refSupportY - groundSlightlyBack > this.ledgeDropThreshold || this.speed > 0.35) {
          this.steppedOffLedge = true;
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
    this.gp = gaitParams(vCadence);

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
        if (leg.mode === 'stance' && other.mode === 'stance' && q < beta) {
          const localX = (leg.ankle.x - this.x) * cs - (leg.ankle.z - this.z) * sn;
          const localZ = (leg.ankle.x - this.x) * sn + (leg.ankle.z - this.z) * cs;
          const distXZ = Math.hypot(leg.ankle.x - this.x, leg.ankle.z - this.z);
          const effFace = this.effectiveFaceYaw;
          const strafeCrossed = effFace !== null && leg.side * localX < 0.015;
          const spNow = this.speed;
          const alongVel =
            effFace !== null && spNow > 0.12
              ? ((leg.ankle.x - this.x) * this.vx + (leg.ankle.z - this.z) * this.vz) / spNow
              : localZ;
          if ((alongVel < -0.44 && distXZ > 0.5) || strafeCrossed) {
            emergencyRelease = true;
            this.psi = frac(beta + 0.002 - leg.off);
            q = frac(this.psi + leg.off);
            leg.q = q;
            other.prevQ = other.q = frac(this.psi + other.off);
          }
        }

        if (leg.mode === 'stance' && ((q >= beta && !wrapped) || emergencyRelease)) this.liftOff(leg);
        // Akhiri swing HANYA saat fase q benar-benar membungkus 1.0 (wrapped), BUKAN saat beta membesar ketika mengerem sprint!
        if (leg.mode === 'swing' && wrapped) this.touchDown(leg);
        if (leg.mode === 'swing') {
          leg.pivotLift = 0;
          leg.s = clamp((q - leg.loBeta) / Math.max(0.08, 1 - leg.loBeta), 0, 1);
          // Gunakan `loGroundY` (tinggi TANAH pijakan asal, BUKAN `lo.y` yang terangkat saat jinjit lari!)
          // sehingga jalan & lari di tanah datar 100.0% MURNI tidak tersentuh!
          const groundDrop = leg.loGroundY - (leg.land.y - DIM.ankleH);
          const maxPlanS = groundDrop > 0.095 ? 0.24 : 0.86;
          if (leg.s < maxPlanS) {
            const blend =
              groundDrop > 0.095
                ? leg.s < 0.18
                  ? 1
                  : Math.min(1, 16 * dt)
                : leg.s < 0.38
                  ? 1
                  : Math.min(1, 16 * dt * (1 - smoothstep(0.52, 0.86, leg.s)));
            this.planLanding(leg, this.gp, blend);
          }
          this.evalSwing(leg);
        } else {
          this.pivotStanceFoot(leg, dt);
          this.evalStance(leg, q, beta);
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
    leg.loBeta = Math.min(leg.q, 0.92);
    leg.lo.copy(leg.ankle);
    // Simpan tinggi TANAH pijakan asal (sebelum tumit terangkat `evalStance`!) agar jalan/lari di tanah datar tahu `groundDrop === 0`!
    leg.loGroundY = leg.planted.y - DIM.ankleH;
    leg.loYaw = leg.yaw;
    leg.loPitch = leg.pitch;
    let rx = leg.lo.x - this.x;
    let rz = leg.lo.z - this.z;
    const rm = Math.hypot(rx, rz);
    if (rm > 0.62) {
      rx *= 0.62 / rm;
      rz *= 0.62 / rm;
    }
    leg.relLo.x = rx;
    leg.relLo.z = rz;
    leg.s = 0;
    this.planLanding(leg, this.gp);
  }
  private touchDown(leg: Leg) {
    const dropFromUpper = leg.loGroundY - (leg.land.y - DIM.ankleH);
    if (dropFromUpper > 0.095 && dropFromUpper <= this.ledgeDropThreshold + 0.05) {
      this.stepDownLandingDip = Math.max(this.stepDownLandingDip, clamp(dropFromUpper * 0.72, 0.02, 0.28));
    }
    leg.mode = 'stance';
    leg.pivotLift = 0;
    leg.planted.copy(leg.land);
    leg.plantedYaw = leg.landYaw;
    leg.plantedPitch = leg.landPitch;
    leg.ankle.copy(leg.land);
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
  private planLanding(leg: Leg, p: GaitParams, blend = 1) {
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
      sp > 1.65 &&
      vdm > 0.1 &&
      this.vx * this.vdx + this.vz * this.vdz < -0.3 * sp * vdm;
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
      // MODE NGEREM KENCANG: Kaki menjorok KE DEPAN arah laju (+0.30..+0.42m di depan panggul) untuk nahan & ngerem badan!
      const vDirX = this.vx / sp;
      const vDirZ = this.vz / sp;
      dx = vDirX;
      dz = vDirZ;
      const brakeReach = lerp(0.24, 0.42, maxBrake);
      const sideX = leg.side * DIM.hipHalf * 1.12;
      rlx = sideX * Math.cos(predHeading) + vDirX * brakeReach;
      rlz = -sideX * Math.sin(predHeading) + vDirZ * brakeReach;
      brakeHeelDig = 0.34 * maxBrake; // angkat ujung kaki / tancapkan tumit saat ngerem!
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
      // Kaki mendarat dekat di bawah/sedikit depan panggul; sebagian besar langkah = dorongan ke BELAKANG
      const frontFraction = lerp(0.36, 0.26, runBias);
      const maxReach = lerp(0.3, 0.34, runBias);
      const reach = Math.min(p.beta * (reachSpeed / p.f) * frontFraction, maxReach);

      // Jaga lebar jalur anatomi kiri/kanan agar tidak menyilang kaki tumpu
      const sideX = leg.side * DIM.hipHalf;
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
    const idealX = predHipX + rlx;
    const idealZ = predHipZ + rlz;
    // Saat mode ngerem aktif, percepat respons target darat agar kaki ayun langsung menancap di depan!
    const effBlend = maxBrake > 0.2 ? Math.max(blend, 0.55) : blend;
    let lx = effBlend >= 0.999 ? idealX : lerp(leg.land.x, idealX, effBlend);
    let lz = effBlend >= 0.999 ? idealZ : lerp(leg.land.z, idealZ, effBlend);

    const runCap = smoothstep(V_WALK_MAX * 0.85, GAIT.maxSpeed, Math.max(sp, vdm));
    const maxHipRad = maxBrake > 0.15 ? 0.48 : lerp(0.36, 0.4, runCap);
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

    leg.relLand.x = lx - predHipX;
    leg.relLand.z = lz - predHipZ;
    leg.land.x = lx;
    leg.land.z = lz;
    leg.landYaw = lyaw;
    this.placeFoot(lx, lz, lyaw, this.tmpA);
    if (this.allowLedgeDrop && this.groundS.value - (this.tmpA.y - DIM.ankleH) > this.ledgeDropThreshold) {
      leg.land.y = this.groundS.value + DIM.ankleH;
      leg.landPitch = 0;
    } else {
      leg.land.y = this.tmpA.y;
      const runStrikeLift = 0.22 * runCap * (1 - maxBrake);
      leg.landPitch = clamp(this.tmpA.pitch + brakeHeelDig + runStrikeLift, -0.35, 0.48);
    }
    this.planArc(leg, 0.055 + 0.015 * Math.min(sp, 3.0), dx, dz);
  }

  private planArc(leg: Leg, h0: number, dx: number, dz: number) {
    const groundDrop = leg.loGroundY - (leg.land.y - DIM.ankleH);
    if (groundDrop > 0.095) {
      leg.H = 0.045;
      return;
    }
    let H = Math.min(h0, 0.22);
    const t = this.terrain;
    const floorY = Math.min(leg.lo.y, leg.land.y) - DIM.ankleH;
    for (let i = 0; i < 5; i++) {
      const s = 0.2 + i * 0.15;
      const e = s - Math.sin(TAU * s) / TAU;
      const x = lerp(leg.lo.x, leg.land.x, e);
      const z = lerp(leg.lo.z, leg.land.z, e);
      const g = Math.max(
        t.heightAt(x, z, this.groundS.value),
        t.heightAt(x + dx * DIM.footLen, z + dz * DIM.footLen, this.groundS.value)
      );
      const margin = 0.065 * smoothstep(0.01, 0.06, g - floorY);
      const base = lerp(leg.lo.y, leg.land.y, s * s * (3 - 2 * s));
      const need = (g + DIM.ankleH + margin - base) / Math.sin(Math.PI * s);
      if (need > H) H = need;
    }
    leg.H = Math.min(H, 0.62);
  }

  /**
   * Lintasan ayun siklik relatif-panggul dengan penguncian ruang-dunia mulus di ujung lepas & ujung darat:
   * - Di tanah datar (`|groundStepDiff| <= 0.095`): 100.000% IDENTIK BIT-DEMI-BIT dengan algoritma walk & run asli!
   * - HANYA saat meniti anak tangga nyata (`|groundStepDiff| > 0.095`): menyesuaikan busur melewati bibir anak tangga!
   */
  private evalSwing(leg: Leg) {
    const s = leg.s;
    const runRun = smoothstep(V_WALK_MAX * 0.85, GAIT.maxSpeed, this.speed) * (1 - this.brakeIntensity);

    const cs = Math.cos(this.heading);
    const sn = Math.sin(this.heading);

    const groundDrop = leg.loGroundY - (leg.land.y - DIM.ankleH);
    const groundStepDiff = Math.abs(groundDrop);
    const stairSuppress = groundStepDiff > 0.095 ? 1 - smoothstep(0.095, 0.24, groundStepDiff) : 1;

    const eWalk = s * s * (3 - 2 * s);
    const eRun = smoothstep(0.32, 0.96, s);
    const e = lerp(eWalk, eRun, runRun * stairSuppress);
    const rearKickBack = -0.24 * runRun * stairSuppress * Math.sin(Math.PI * clamp(s / 0.58, 0, 1));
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

    if (groundDrop > 0.095) {
      // Khusus turun anak tangga / teras (`groundDrop > 9.5cm`): julurkan kaki melewati bibir atas dulu baru turun ke anak tangga bawah!
      const eHoriz = smoothstep(0.0, 0.48, s);
      let wx = lerp(leg.lo.x, leg.land.x, eHoriz);
      let wz = lerp(leg.lo.z, leg.land.z, eHoriz);
      const lxD = (wx - this.x) * cs - (wz - this.z) * sn;
      const lzD = (wx - this.x) * sn + (wz - this.z) * cs;
      const minSideD = DIM.hipHalf * 0.85;
      const safeLxD = leg.side > 0 ? Math.max(minSideD, lxD) : Math.min(-minSideD, lxD);
      if (safeLxD !== lxD) {
        const corr = lerp(lxD, safeLxD, Math.sin(Math.PI * s));
        wx = this.x + corr * cs + lzD * sn;
        wz = this.z - corr * sn + lzD * cs;
      }
      leg.ankle.x = wx;
      leg.ankle.z = wz;
    } else {
      const bLo = smoothstep(0, 0.14, s);
      const bLand = smoothstep(0.78, 1, s);
      leg.ankle.x = lerp(lerp(leg.lo.x, px, bLo), leg.land.x, bLand);
      leg.ankle.z = lerp(lerp(leg.lo.z, pz, bLo), leg.land.z, bLand);
    }

    const curLz = (leg.ankle.x - this.x) * sn + (leg.ankle.z - this.z) * cs;
    const behindAmt = clamp((-curLz - 0.14) / 0.4, 0, 1);
    const rearButtKick = 0.38 * runRun * behindAmt * Math.sin(Math.PI * clamp(s / 0.62, 0, 1));
    const clearArc = leg.H * Math.sin(Math.PI * s);
    const vertProgress = groundDrop > 0.095 ? smoothstep(0.46, 1.0, s) : s * s * (3 - 2 * s);
    leg.ankle.y = lerp(leg.lo.y, leg.land.y, vertProgress) + Math.max(clearArc, rearButtKick) + this.hopY;
    leg.yaw = leg.loYaw + wrapAngle(leg.landYaw - leg.loYaw) * smoothstep(0.08, 0.95, s);

    const stepDownAmt = groundDrop > 0.095 ? clamp((groundDrop - 0.09) / 0.28, 0, 1) : 0;
    const isMovingBack = this.isOmniPush && this.forwardSpeed < -0.15;
    const pushToeExtend = -0.32 * smoothstep(0.2, 3.0, this.speed) * Math.sin(Math.PI * clamp(s / 0.54, 0, 1));
    const heelStrikeLift =
      stepDownAmt > 0.01 || isMovingBack
        ? -0.28 * Math.max(stepDownAmt, isMovingBack ? 0.65 : 0) * Math.sin(Math.PI * smoothstep(0.35, 0.98, s))
        : lerp(0.16, 0.3, runRun) * smoothstep(0.2, 2.2, this.speed) * Math.sin(Math.PI * smoothstep(0.56, 1, s));
    leg.pitch =
      leg.loPitch * (1 - smoothstep(0, 0.48, s)) +
      leg.landPitch * smoothstep(0.65, 1, s) +
      pushToeExtend +
      heelStrikeLift;

    // Jaminan bebas tembus lantai (zero floor penetration) pada pergelangan, tumit, maupun ujung jari kaki selama melayang,
    // SEKALIGUS mengabaikan permukaan atas dinding platform tinggi (> refFloor + maxClimb) agar kaki tidak pernah nempel ke atap platform!
    if (this.terrain.solids.length) {
      const c = this.terrain.collideCircle(leg.ankle.x, leg.ankle.z, FOOT_R, this.colTmp, this.groundS.value);
      leg.ankle.x = c.x;
      leg.ankle.z = c.z;
    }
    {
      const ec = this.terrain.collideElevatedBoxes(leg.ankle.x, leg.ankle.z, FOOT_R, this.groundS.value, GAIT.maxClimb, this.colTmp);
      leg.ankle.x = ec.x;
      leg.ankle.z = ec.z;
    }
    const sy = Math.sin(leg.yaw);
    const cy = Math.cos(leg.yaw);
    const refF = this.groundS.value;
    const capWall = (hVal: number) => (hVal - refF > GAIT.maxClimb + 0.06 ? refF : hVal);
    const gAnk = capWall(this.terrain.heightAt(leg.ankle.x, leg.ankle.z, refF)) + DIM.ankleH;
    const gToe = capWall(this.terrain.heightAt(leg.ankle.x + sy * DIM.footLen, leg.ankle.z + cy * DIM.footLen, refF)) + DIM.ankleH;
    const gHeel = capWall(this.terrain.heightAt(leg.ankle.x - sy * DIM.heelBack, leg.ankle.z - cy * DIM.heelBack, refF)) + DIM.ankleH;
    const spPitch = Math.sin(leg.pitch);
    const minByToe = gToe - spPitch * DIM.footLen;
    const minByHeel = gHeel + spPitch * DIM.heelBack;
    const minAnkleY = Math.max(gAnk, minByToe, minByHeel);
    if (leg.ankle.y < minAnkleY) leg.ankle.y = minAnkleY;
  }

  private evalStance(leg: Leg, q: number, beta: number) {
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
    let pushMax = lerp(0.64, 0.8, smoothstep(V_WALK_MAX * 0.85, GAIT.maxSpeed, this.speed));
    // Batasi guliran pergelangan ke depan bila tepat di depan jari kaki ada dinding anak tangga vertikal
    const hToeAhead = this.terrain.heightAt(
      leg.planted.x + sy * (DIM.footLen + 0.04),
      leg.planted.z + cy * (DIM.footLen + 0.04)
    );
    if (hToeAhead - (leg.planted.y - DIM.ankleH) > 0.06) {
      pushMax = Math.min(pushMax, 0.28);
    }
    const ph = Math.max(pushMax * m, leg.pivotLift);

    leg.ankle.x = leg.planted.x + sy * DIM.footLen * (1 - Math.cos(ph));
    leg.ankle.z = leg.planted.z + cy * DIM.footLen * (1 - Math.cos(ph));
    leg.ankle.y = leg.planted.y + DIM.footLen * Math.sin(ph);
    leg.yaw = leg.plantedYaw;
    leg.pitch = leg.plantedPitch - ph;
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
    leg.s = clamp(leg.settleT / 0.13, 0, 1);
    this.evalSwing(leg);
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
        this.evalStance(leg, 0, this.gp.beta);
        leg.q = 0;
      }
    }
    if (this.state === 'settling' && this.legs.every((l) => this.isFree(l) || (l.mode === 'stance' && !this.needsRest(l)))) {
      this.state = 'idle';
    }
  }

  private computeSupport(leg: Leg) {
    let w = 1;
    let y = leg.planted.y - DIM.ankleH;
    if (leg.mode === 'stance') {
      if (this.state === 'moving') {
        const snH = Math.sin(this.heading);
        const csH = Math.cos(this.heading);
        const localZ = (leg.planted.x - this.x) * snH + (leg.planted.z - this.z) * csH;
        const rearFade = 1 - smoothstep(0.24, 0.42, -localZ);
        const phaseFade = 1 - smoothstep(this.gp.beta - 0.16, this.gp.beta, leg.q);
        w = Math.min(rearFade, phaseFade);
      }
      y = leg.planted.y - DIM.ankleH;
    } else {
      w = leg.mode === 'swing' ? smoothstep(0.4, 1, leg.s) : 0.15 + 0.85 * Math.abs(2 * leg.s - 1);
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

  /* ───────── 5) TINGGI BADAN TEGAK ALAMI ───────── */
  private updateBody(dt: number) {
    const v = this.speed;
    const [a, b] = this.legs;
    const sw = a.support + b.support;
    let gT: number;
    if (sw < 0.02) gT = this.terrain.heightAt(this.x, this.z, this.groundS.value);
    else gT = (a.support * a.supportY + b.support * b.supportY) / sw;
    // Di tanah datar (`|gT - groundS| < 0.08`), gunakan `omega = 10` asli 100% utuh; hanya percepat saat menanjak tangga curam!
    const elevDiff = Math.abs(gT - this.groundS.value);
    const gOmega = elevDiff > 0.08 ? lerp(10, 28, smoothstep(0.08, 0.25, elevDiff)) : 10;
    let G_s = this.groundS.update(gT, gOmega, dt);
    const rawHere = this.terrain.heightAt(this.x, this.z, Math.max(G_s, gT));
    if (rawHere - G_s > 0.22 && rawHere - G_s <= GAIT.maxClimb + 0.25) {
      G_s = rawHere - 0.22;
      this.groundS.value = G_s;
    } else if (gT - G_s > 0.22) {
      G_s = gT - 0.22;
      this.groundS.value = G_s;
    }

    const vW = V_WALK_MAX;
    // Tekuk lutut kaki tumpu HANYA saat benar-benar turun anak tangga / teras (`loGroundY - landGroundY > 9.5cm`, NOL di tanah datar!)
    let targetStepDownSquat = this.stepDownLandingDip;
    for (const leg of this.legs) {
      if (leg.mode === 'swing') {
        const trueDrop = leg.loGroundY - (leg.land.y - DIM.ankleH);
        if (trueDrop > 0.095 && trueDrop <= this.ledgeDropThreshold + 0.05) {
          targetStepDownSquat = Math.max(targetStepDownSquat, trueDrop * 0.72 * smoothstep(0.08, 0.88, leg.s));
        }
      }
    }
    this.stepDownSquatS = targetStepDownSquat > 0.001 || this.stepDownSquatS > 0.001
      ? lerp(this.stepDownSquatS, targetStepDownSquat, Math.min(1, 18 * dt))
      : 0;
    const stepDownSquat = this.stepDownSquatS;
    // Saat mengerem keras dari kecepatan tinggi, tekuk lutut kuda-kuda sedikit (-5cm) untuk menyerap momentum pengereman!
    const brakeCrouch = 0.045 * this.brakeIntensity;
    const h0 = DIM.L * (1 - 0.003 * smoothstep(0.05, vW, v) - brakeCrouch) - stepDownSquat;

    const moveF = this.state === 'moving' ? smoothstep(0.05, 0.4, v) : 0;
    const { bob, hop } = this.bobAt();
    this.bob = bob * moveF;
    this.hopY = hop * moveF;

    let y = G_s + DIM.ankleH + h0 + this.bob + this.hopY;

    const lmax = DIM.L * 0.9999;
    const cs = Math.cos(this.heading);
    const sn = Math.sin(this.heading);
    const onStairDescent = stepDownSquat > 0.01;
    for (const leg of this.legs) {
      if (this.isFree(leg) && leg.ext.lift > 0.03) continue;
      if (!onStairDescent) {
        // Tanah datar & lari normal: 100.0% identik dengan rumus asli!
        if (leg.mode !== 'stance' || leg.support < 0.5) continue;
        const hx = this.x + (leg.side * DIM.hipHalf + this.sway) * cs;
        const hz = this.z - (leg.side * DIM.hipHalf + this.sway) * sn;
        const d = Math.min(Math.hypot(leg.ankle.x - hx, leg.ankle.z - hz), 0.96 * DIM.L);
        const yMax = leg.ankle.y + Math.sqrt(lmax * lmax - d * d);
        if (y > yMax) y = yMax;
      } else {
        let kClamp = 0;
        if (leg.mode === 'stance') {
          if (leg.support < 0.05) continue;
          kClamp = smoothstep(0.08, 0.62, leg.support);
        } else if (leg.mode === 'swing' && leg.loGroundY - (leg.land.y - DIM.ankleH) > 0.095 && leg.s > 0.62) {
          kClamp = smoothstep(0.62, 1.0, leg.s);
        } else {
          continue;
        }
        const hx = this.x + (leg.side * DIM.hipHalf + this.sway) * cs;
        const hz = this.z - (leg.side * DIM.hipHalf + this.sway) * sn;
        const d = Math.min(Math.hypot(leg.ankle.x - hx, leg.ankle.z - hz), 0.96 * DIM.L);
        const yMax = leg.ankle.y + Math.sqrt(lmax * lmax - d * d);
        if (y > yMax) y = lerp(y, yMax, kClamp);
      }
    }
    const yMin = Math.min(this.terrain.heightAt(this.x, this.z), G_s) + DIM.ankleH + 0.44;
    if (y < yMin) y = yMin;
    this.pelvisY = y;

    const walkFade = smoothstep(0.15, 0.9, v) * (1 - 0.65 * smoothstep(vW, vW + 1.5, v));
    const swGait = this.state === 'moving' ? 0.018 * walkFade * Math.cos(TAU * (this.psi - this.gp.beta / 2)) : 0;
    this.sway = swGait + this.extSway;
  }

  private bobAt() {
    const { f, beta } = this.gp;
    const v = this.speed;
    const u = this.stepU;
    const A = 0.02 + 0.01 * smoothstep(0.3, 2, v);
    const walkBob = (A / 2) * Math.cos(TAU * (u - beta));
    const r = smoothstep(0.5, 0.42, beta);
    let runBob = 0;
    let hop = 0;
    if (r > 0) {
      const c = Math.min(1, 2 * beta);
      if (u < c) runBob = -0.032 * Math.sin((Math.PI * u) / c);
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
    this.reversalActive = false;
    this.brakeIntensity = 0;
    this.steppedOffLedge = false;
    this.lastWallHitSpeed = 0;
    this.flight = false;

    const g = this.terrain.heightAt(x, z, y);
    this.groundS.reset(g);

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
