/**
 * vehicleManager.ts — Kendaraan yang bisa dikendarai di Playtest (haul truck, pickup 4×4, excavator rantai).
 *
 * Kontrol saat mengemudi:
 *   Roda   : W gas · S rem (diam → mundur) · A/D kemudi · Spasi rem tangan · B/N angkat/turunkan bak (truk)
 *   Rantai : W/S maju/mundur · A/D belok (diam = putar di tempat)
 *            I/K boom naik/turun · J/L swing kiri/kanan · U/O stick tarik/julur · N/M bucket tekuk/buka
 *   E      : naik / turun kendaraan (dari pintu terdekat)
 * Kalibrasi (angka tipikal kelasnya): truk 40 t (33 t kosong, 380 kW, 7 gigi, 67 km/h), pickup 2,2 t 150 kW 4WD,
 * excavator 70 t (rantai 5.7 m, gauge 2.9 m, 5 km/h, swing ±7 rpm, bucket ±4.5 m³ ≈ 8 t batuan lepas).
 */
import * as THREE from 'three';
import { stallJitter, type ArmAngles } from './excavatorIK';
import { WheeledPhysics, TrackedPhysics, type WheeledSpec, type TrackedSpec, type GroundQuery, type StaticCollider } from './vehiclePhysics';
import { buildHaulTruck, buildPickup, buildExcavator, HAUL, PICKUP, EXC, BUCKET_COM, type HaulTruckModel, type PickupModel, type ExcavatorModel, type VehicleAccess, type WheelVis } from './vehicleModels';

const D2R = Math.PI / 180;
const SUBSTEPS = 2;

/* ═══════════════════════ Spesifikasi ═══════════════════════ */
function wheelMountY(restCenterY: number, travel: number, hz: number) {
  const sag = 9.81 / Math.pow(2 * Math.PI * hz, 2);
  return restCenterY + travel - sag;
}
export const TRUCK_SPEC: WheeledSpec = (() => {
  const travel = 0.35;
  const hz = 1.4;
  const y = wheelMountY(HAUL.wheelR, travel, hz);
  const r = HAUL.wheelR;
  return {
    name: 'Haul truck 40 t',
    mass: 33000,
    dims: [4.2, 3.4, 9.0],
    com: [0, 1.55, 0.7],
    wheels: [
      { pos: [HAUL.front.x, y, HAUL.front.z], radius: r, width: 0.68, steer: 1, drive: false, handbrake: false },
      { pos: [-HAUL.front.x, y, HAUL.front.z], radius: r, width: 0.68, steer: 1, drive: false, handbrake: false },
      { pos: [HAUL.rear.x, y, HAUL.rear.z], radius: r, width: 1.28, steer: 0, drive: true, handbrake: true },
      { pos: [-HAUL.rear.x, y, HAUL.rear.z], radius: r, width: 1.28, steer: 0, drive: true, handbrake: true },
    ],
    travel,
    suspHz: hz,
    damping: 0.45,
    engine: { maxTorque: 2500, maxPower: 380000, idleRpm: 700, peakTorqueRpm: 1300, redline: 2100 },
    gears: [4.6, 3.4, 2.5, 1.85, 1.38, 1.0, 0.75],
    reverse: 4.6,
    finalDrive: 14.5,
    efficiency: 0.85,
    topSpeed: 18.6,
    brakeTorque: 65000,
    steerMax: 0.6,
    steerSpeedFactor: 0.5,
    mu: 0.75,
    rollingRes: 0.02,
    cdA: 13,
    hull: [
      [2.1, 0.7, 4.5], [-2.1, 0.7, 4.5], [2.1, 0.7, -4.4], [-2.1, 0.7, -4.4],
      [2.1, 2.9, 4.5], [-2.1, 2.9, 4.5], [2.2, 4.4, 4.0], [-2.2, 4.4, 4.0],
      [2.2, 4.2, -4.3], [-2.2, 4.2, -4.3], [0, 0.6, 0], [0, 4.4, 0],
    ],
    payloadAt: [0, 3.3, -0.6],
    antiRoll: 0.6,
  };
})();
export const PICKUP_SPEC: WheeledSpec = (() => {
  const travel = 0.25;
  const hz = 1.5;
  const y = wheelMountY(PICKUP.wheelR, travel, hz);
  const r = PICKUP.wheelR;
  return {
    name: 'Pickup 4×4',
    mass: 2200,
    dims: [1.85, 1.5, 5.3],
    com: [0, 0.66, 0.15],
    wheels: [
      { pos: [PICKUP.front.x, y, PICKUP.front.z], radius: r, width: 0.27, steer: 1, drive: true, handbrake: false },
      { pos: [-PICKUP.front.x, y, PICKUP.front.z], radius: r, width: 0.27, steer: 1, drive: true, handbrake: false },
      { pos: [PICKUP.rear.x, y, PICKUP.rear.z], radius: r, width: 0.27, steer: 0, drive: true, handbrake: true },
      { pos: [-PICKUP.rear.x, y, PICKUP.rear.z], radius: r, width: 0.27, steer: 0, drive: true, handbrake: true },
    ],
    travel,
    suspHz: hz,
    damping: 0.4,
    engine: { maxTorque: 450, maxPower: 150000, idleRpm: 800, peakTorqueRpm: 1800, redline: 4000 },
    gears: [4.7, 2.9, 1.9, 1.4, 1.0, 0.75],
    reverse: 4.0,
    finalDrive: 3.9,
    efficiency: 0.88,
    topSpeed: 33,
    brakeTorque: 2600,
    steerMax: 0.62,
    steerSpeedFactor: 0.6,
    mu: 0.85,
    rollingRes: 0.015,
    cdA: 1.1,
    antiRoll: 0.9,
    hull: [
      [0.92, 0.45, 2.7], [-0.92, 0.45, 2.7], [0.92, 0.45, -2.65], [-0.92, 0.45, -2.65],
      [0.88, 1.85, 0.05], [-0.88, 1.85, 0.05], [0.88, 1.85, -0.8], [-0.88, 1.85, -0.8],
      [0.92, 1.08, 2.4], [-0.92, 1.08, 2.4], [0.92, 1.08, -2.6], [-0.92, 1.08, -2.6],
    ],
  };
})();
// bucket 4,5 m³ × batuan lepas ±1,8 t/m³ ≈ 8 t; counterweight 14 t → beban samping ±12 t di 8 m masih stabil (margin ±30%)
const ARM_MOMENT_MAX = 1.9e6;
const EXC_MASS = { total: 70000, boom: 6500, stick: 3200, bucket: 4000, cw: 14000, loadMax: 8000 };
export const EXC_SPEC: TrackedSpec = (() => {
  const travel = 0.08;
  const hz = 3;
  const sag = 9.81 / Math.pow(2 * Math.PI * hz, 2);
  return {
    name: 'Excavator 70 t',
    mass: EXC_MASS.total,
    dims: [3.4, 3.0, 5.7],
    com: [0, 0.75, 0],
    gauge: EXC.gauge,
    contactLen: EXC.trackLen - 1.0,
    rollers: 7,
    rollerY: travel - sag,
    travel,
    suspHz: hz,
    damping: 0.6,
    maxSpeed: 1.4,
    accel: 1.6,
    muLong: 0.9,
    muLat: 0.6,
    hull: [
      [1.85, 0.25, 2.9], [-1.85, 0.25, 2.9], [1.85, 0.25, -2.9], [-1.85, 0.25, -2.9],
      [1.85, 1.2, 2.9], [-1.85, 1.2, 2.9], [1.85, 1.2, -2.9], [-1.85, 1.2, -2.9],
      [1.7, 3.2, 1.6], [-1.7, 3.2, 1.6], [1.7, 2.6, -3.2], [-1.7, 2.6, -3.2],
    ],
  };
})();

/* ═══════════════════════ Input ═══════════════════════ */
export const CODES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyB', 'KeyN', 'KeyM', 'KeyI', 'KeyK', 'KeyJ', 'KeyL', 'KeyU', 'KeyO', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] as const;
export type Code = (typeof CODES)[number];

export interface VehicleHud {
  label: string;
  kind: VehicleKind;
  speedKmh: number;
  gear: string;
  rpm: number;
  payloadT: number;
  extra: string;
  hint: string;
}
export type VehicleKind = 'truck' | 'pickup' | 'excavator';

interface VehicleBase {
  id: string;
  kind: VehicleKind;
  label: string;
  root: THREE.Object3D;
  /** jalur naik/turun, pintu, setir/joystick (dipakai animator pengemudi) */
  access: VehicleAccess;
  /** tinggi bidik kamera & jarak kamera */
  camH: number;
  camDist: number;
  step(dt: number, keys: Set<Code> | null, ground: GroundQuery, colliders: StaticCollider[], all: Vehicle[]): void;
  sync(): void;
  hud(): VehicleHud;
  heading(): number;
  speed(): number;
  position(): THREE.Vector3;
  /** sudut kemudi tampilan (−1..1) untuk tangan di setir */
  steerVis(): number;
  /** joystick [kiriX, kiriZ, kananX, kananZ] (−1..1) */
  stickVis(): [number, number, number, number];
  /** siapkan turun: berhenti / house lurus. true = siap. */
  prepareExit(dt: number): boolean;
  tunables(): VehicleTunable[];
}
export type Vehicle = VehicleBase;
export interface VehicleTunable {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  get(): number;
  set(v: number): void;
}

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();

/* ═══════════════════════ Kendaraan roda ═══════════════════════ */
export interface CustomWheeledModel {
  root: THREE.Group;
  body: THREE.Group;
  wheels: WheelVis[];
  access: VehicleAccess;
  beacon?: THREE.Mesh;
}

export class WheeledVehicle implements VehicleBase {
  phys: WheeledPhysics;
  bedTilt = 0; // rad
  /** Perintah kemudi analog (autopilot film) — bila ada, menggantikan gas/rem/setir dari tombol. */
  driveCmd: { throttle: number; brake: number; steer: number } | null = null;
  constructor(
    public id: string,
    public kind: 'truck' | 'pickup',
    public label: string,
    public model: HaulTruckModel | PickupModel | CustomWheeledModel,
    spec: WheeledSpec,
    x: number,
    z: number,
    heading: number,
    ground: GroundQuery,
    public camH: number,
    public camDist: number
  ) {
    // spesifikasi disalin per unit agar slider satu kendaraan tidak mengubah unit lain
    this.phys = new WheeledPhysics({ ...spec, engine: { ...spec.engine }, wheels: spec.wheels.map((w) => ({ ...w })) }, x, z, heading, ground);
    this.sync();
  }
  get access() {
    return this.model.access;
  }
  steerVis() {
    return this.phys.steer / Math.max(0.01, this.phys.spec.steerMax);
  }
  stickVis(): [number, number, number, number] {
    return [0, 0, 0, 0];
  }
  prepareExit() {
    return Math.abs(this.phys.speed) < 0.4;
  }
  tunables(): VehicleTunable[] {
    const S = this.phys.spec;
    const p = this.phys;
    const list: VehicleTunable[] = [
      { key: 'top', label: 'Kecepatan maks', min: 10, max: this.kind === 'truck' ? 70 : 160, step: 1, unit: 'km/h', get: () => S.topSpeed * 3.6, set: (v) => (S.topSpeed = v / 3.6) },
      { key: 'power', label: 'Tenaga mesin', min: 50, max: this.kind === 'truck' ? 600 : 250, step: 5, unit: 'kW', get: () => S.engine.maxPower / 1000, set: (v) => (S.engine.maxPower = v * 1000) },
      { key: 'brake', label: 'Rem', min: 0.3, max: 2, step: 0.05, unit: '×', get: () => S.brakeTorque / (this.kind === 'truck' ? 65000 : 2600), set: (v) => (S.brakeTorque = v * (this.kind === 'truck' ? 65000 : 2600)) },
      { key: 'steer', label: 'Sudut setir', min: 15, max: 45, step: 1, unit: '°', get: () => (S.steerMax * 180) / Math.PI, set: (v) => (S.steerMax = (v * Math.PI) / 180) },
      { key: 'susp', label: 'Kekerasan suspensi', min: 0.8, max: 3, step: 0.05, unit: 'Hz', get: () => S.suspHz, set: (v) => { S.suspHz = v; p.setPayload(p.payload); } },
      { key: 'grip', label: 'Cengkeram ban', min: 0.3, max: 1.2, step: 0.05, unit: 'μ', get: () => S.mu, set: (v) => (S.mu = v) },
    ];
    if (this.kind === 'truck') list.push({ key: 'payload', label: 'Muatan', min: 0, max: 36, step: 0.5, unit: 't', get: () => p.payload / 1000, set: (v) => p.setPayload(v * 1000) });
    return list;
  }
  get root() {
    return this.model.root;
  }
  step(dt: number, keys: Set<Code> | null, ground: GroundQuery, colliders: StaticCollider[]) {
    const k = keys ?? new Set<Code>();
    const input = {
      throttle: k.has('KeyW') || k.has('ArrowUp') ? 1 : 0,
      brake: k.has('KeyS') || k.has('ArrowDown') ? 1 : 0,
      steer: (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0),
      handbrake: k.has('Space'),
    };
    if (this.driveCmd) {
      input.throttle = this.driveCmd.throttle;
      input.brake = this.driveCmd.brake;
      input.steer = this.driveCmd.steer;
    }
    const park = !keys && !this.driveCmd; // tanpa pengemudi aktif → parkir (rem penuh semua roda)
    // bak truk (hidrolik hoist)
    if (this.kind === 'truck') {
      const max = 52 * D2R;
      if (k.has('KeyB')) this.bedTilt = Math.min(max, this.bedTilt + 11 * D2R * dt * SUBSTEPS);
      if (k.has('KeyN')) this.bedTilt = Math.max(0, this.bedTilt - 16 * D2R * dt * SUBSTEPS);
      if (this.bedTilt > 28 * D2R && this.phys.payload > 0) {
        const rate = 9000 * ((this.bedTilt - 28 * D2R) / (max - 28 * D2R) + 0.2);
        this.phys.setPayload(Math.max(0, this.phys.payload - rate * dt * SUBSTEPS));
      }
      if (k.has('KeyB') || k.has('KeyN')) this.phys.asleep = false;
    }
    for (let i = 0; i < SUBSTEPS; i++) this.phys.step(dt, { ...input, park }, ground, colliders);
  }
  sync() {
    const b = this.phys.body;
    const m = this.model;
    m.root.position.copy(b.pos);
    m.root.quaternion.copy(b.quat);
    const S = this.phys.spec;
    this.phys.ws.forEach((st, i) => {
      const w = m.wheels[i];
      if (!w) return;
      const len = Math.max(0, Math.min(S.travel, st.prevLen));
      w.steer.position.y = S.wheels[i].pos[1] - len;
      w.steer.rotation.y = -st.steerAngle;
      w.spin.rotation.x = st.spin;
    });
    if (this.kind === 'truck' && 'bed' in m && 'updateHoists' in m) {
      const t = m as HaulTruckModel;
      t.bed.rotation.x = -this.bedTilt;
      t.updateHoists();
      const f = this.phys.payload / 36000;
      t.load.visible = f > 0.01;
      t.load.scale.set(1, Math.max(0.02, f), 1);
    } else if ('flag' in m && m.flag) {
      // bendera buggy-whip bergoyang menurut kecepatan
      const pm = m as PickupModel;
      pm.flag.rotation.z = Math.sin(performance.now() / 120) * Math.min(0.5, Math.abs(this.phys.speed) * 0.04);
    }
    if (m.beacon) m.beacon.visible = true;
  }
  heading() {
    return this.phys.body.heading();
  }
  speed() {
    return this.phys.speed;
  }
  position() {
    return this.phys.body.pos;
  }
  /** titik tengah bak di dunia + setengah ukuran (untuk menerima muatan bucket) */
  bedContains(p: THREE.Vector3) {
    if (this.kind !== 'truck') return false;
    _v.copy(p);
    this.model.root.worldToLocal(_v);
    return Math.abs(_v.x) < 2.1 && _v.z > -4.3 && _v.z < 1.9 && _v.y > 1.8 && _v.y < 10;
  }
  hud(): VehicleHud {
    const p = this.phys;
    const gear = p.gear < 0 ? 'R' : String(p.gear);
    return {
      label: this.label,
      kind: this.kind,
      speedKmh: Math.abs(p.speed) * 3.6,
      gear,
      rpm: p.rpm,
      payloadT: p.payload / 1000,
      extra: this.kind === 'truck' ? `Bak ${Math.round(this.bedTilt / D2R)}°` : '4WD',
      hint: this.kind === 'truck' ? 'W gas · S rem/mundur · A/D setir · Spasi rem tangan · B/N bak naik/turun · E turun' : 'W gas · S rem/mundur · A/D setir · Spasi rem tangan · E turun',
    };
  }
}

/* ═══════════════════════ Excavator ═══════════════════════ */
export class ExcavatorVehicle implements VehicleBase {
  kind = 'excavator' as const;
  phys: TrackedPhysics;
  swing = 0;
  boom = 25;
  stick = -95;
  bucket = -20;
  fill = 0; // 0..1 isi bucket
  /** debug: penyebab gerak lengan ditahan pada step terakhir */
  lastBlock = '';
  /** Batas penetrasi tanah/batuan per lokasi (m): batuan keras utuh ~0.06 m (stall), muckpile hasil ledakan ~1.1 m. */
  maxDigPenetration?: (x: number, z: number) => number;
  private prevTipY = 0;
  private prevBucket = 70;
  private prevStick = -95;
  private tip = new THREE.Vector3();
  /** laju sendi (dapat diatur slider) */
  swingRate = 0.72; // rad/s (±7 rpm)
  boomRate = 26;
  stickRate = 34;
  bucketRate = 62;
  private axes: [number, number, number, number] = [0, 0, 0, 0];
  /** Target sendi analog (dari IK path ujung bucket); null = kendali joystick/keyboard. */
  armTarget: ArmAngles | null = null;
  /** Perintah rantai analog (dari IK auto-travel); null = keyboard. */
  driveCmd: { throttle: number; steer: number } | null = null;
  /** Getaran hidrolik 0..1 saat lengan tertahan (stall / relief valve). */
  shudder = 0;
  private jitterT = 0;
  camH = 2.6;
  camDist = 15;
  constructor(
    public id: string,
    public label: string,
    public model: ExcavatorModel,
    x: number,
    z: number,
    heading: number,
    ground: GroundQuery
  ) {
    this.phys = new TrackedPhysics({ ...EXC_SPEC }, x, z, heading, ground);
    // massa badan dasar = total − lengan − counterweight (keduanya ditambahkan sebagai gaya berat di posisinya)
    const base = EXC_MASS.total - EXC_MASS.boom - EXC_MASS.stick - EXC_MASS.bucket - EXC_MASS.cw;
    this.phys.body.mass = base;
    this.sync();
  }
  get root() {
    return this.model.root;
  }
  step(dt: number, keys: Set<Code> | null, ground: GroundQuery, colliders: StaticCollider[], all: Vehicle[]) {
    const k = keys ?? new Set<Code>();
    const T = dt * SUBSTEPS;
    const ax = (p: Code, n: Code) => (k.has(p) ? 1 : 0) - (k.has(n) ? 1 : 0);
    const prev = [this.swing, this.boom, this.stick, this.bucket];
    const penOld = ground.heightAt(this.tip.x, this.tip.z) - this.tip.y;
    // joystick ISO: kiri = swing (X) & stick (Z), kanan = bucket (X) & boom (Z)
    let stalled = false;
    let wanted = [0, 0, 0, 0];
    if (this.armTarget) {
      // servo proporsional dengan batas laju hidrolik (tanpa bang-bang → gerak halus)
      const A = this.armTarget;
      const sv = (err: number, rate: number, zone: number) => clamp(err / zone, -1, 1) * rate * T;
      const dSw = sv(Math.atan2(Math.sin(A.swing - this.swing), Math.cos(A.swing - this.swing)), this.swingRate, 0.25);
      const dBm = sv(A.boom - this.boom, this.boomRate, 6);
      const dSt = sv(A.stick - this.stick, this.stickRate, 8);
      const dBk = sv(A.bucket - this.bucket, this.bucketRate, 10);
      wanted = [dSw, dBm, dSt, dBk];
      this.swing += dSw;
      this.boom = clamp(this.boom + dBm, -40, 62);
      this.stick = clamp(this.stick + dSt, -155, -28);
      this.bucket = clamp(this.bucket + dBk, -170, 5);
      this.axes = [clamp(-dSw / (this.swingRate * T + 1e-9), -1, 1), clamp(dSt / (this.stickRate * T + 1e-9), -1, 1), clamp(-dBk / (this.bucketRate * T + 1e-9), -1, 1), clamp(-dBm / (this.boomRate * T + 1e-9), -1, 1)];
    } else {
      this.axes = [ax('KeyL', 'KeyJ'), ax('KeyO', 'KeyU'), ax('KeyM', 'KeyN'), ax('KeyK', 'KeyI')];
      this.swing += ax('KeyJ', 'KeyL') * this.swingRate * T;
      this.boom = clamp(this.boom + ax('KeyI', 'KeyK') * this.boomRate * T, -40, 62);
      this.stick = clamp(this.stick + ax('KeyO', 'KeyU') * this.stickRate * T, -155, -28);
      this.bucket = clamp(this.bucket + ax('KeyN', 'KeyM') * this.bucketRate * T, -170, 5);
      wanted = [this.swing - prev[0], this.boom - prev[1], this.stick - prev[2], this.bucket - prev[3]];
    }
    // batas gaya hidrolik: gerak yang mendorong ujung bucket menembus batuan keras (di bawah lapisan lepas) tertahan (stall)
    this.applyArm();
    const penNew = ground.heightAt(this.tip.x, this.tip.z) - this.tip.y;
    // kapasitas hidrolik: momen beban lengan di kaki boom dibatasi → beban berat tak bisa diangkat/dijulurkan jauh
    // + LMI (load moment indicator): rasio momen guling/penahan terhadap garis guling di arah lengan ≤ 85%
    const mNew = this.armMoment();
    const sNew = this.tipRatio();
    this.lastBlock = '';
    if ((mNew > ARM_MOMENT_MAX && mNew > this.lastMoment + 1) || (sNew > 0.85 && sNew > this.lastTip + 1e-4)) {
      this.lastBlock += mNew > ARM_MOMENT_MAX ? 'moment ' : 'lmi ';
      if (this.boom > prev[1]) this.boom = prev[1];
      if (this.stick > prev[2]) this.stick = prev[2];
      this.swing = prev[0]; // swing ke arah yang lebih labil juga ditahan
      this.applyArm();
    }
    this.lastMoment = this.armMoment();
    this.lastTip = this.tipRatio();
    const surfaceNy = (x: number, z: number) => {
      const e = 0.5;
      const hx = ground.heightAt(x + e, z) - ground.heightAt(x - e, z);
      const hz = ground.heightAt(x, z + e) - ground.heightAt(x, z - e);
      return (2 * e) / Math.hypot(hx, 2 * e, hz);
    };
    const nyNew = surfaceNy(this.tip.x, this.tip.z);
    const maxPen = this.maxDigPenetration ? this.maxDigPenetration(this.tip.x, this.tip.z) : 1.0;
    // penetrasi tegak lurus maksimum dari gigi + lambung bucket (batuan keras tak boleh ditembus bagian bucket mana pun)
    const probe = (): number => {
      let worst = (ground.heightAt(this.tip.x, this.tip.z) - this.tip.y) * surfaceNy(this.tip.x, this.tip.z);
      if (maxPen < 0.25) {
        const m = this.model;
        m.root.updateMatrixWorld(true);
        for (const q of BUCKET_PROBES) {
          _v.copy(q).applyMatrix4(m.bucket.matrixWorld);
          worst = Math.max(worst, (ground.heightAt(_v.x, _v.z) - _v.y) * surfaceNy(_v.x, _v.z) - 0.1);
        }
      }
      return worst;
    };
    const perpPenNew = maxPen < 0.25 ? probe() : penNew * nyNew;
    let perpPenOld = penOld * nyNew;
    if (maxPen < 0.25 && perpPenNew > maxPen) {
      const keep = [this.swing, this.boom, this.stick, this.bucket];
      [this.swing, this.boom, this.stick, this.bucket] = prev;
      this.applyArm();
      perpPenOld = probe();
      [this.swing, this.boom, this.stick, this.bucket] = keep;
      this.applyArm();
    }
    if (perpPenNew > maxPen && perpPenNew > perpPenOld + 1e-4) {
      if (maxPen < 0.25) {
        // Batuan keras utuh: uji tiap sendi satu per satu dari pose sebelumnya — hanya gerak yang TIDAK menambah penetrasi
        // yang diterima → gigi menempel & menggaruk menyusuri permukaan, dorongan ke dalam tertahan (stall).
        const want = [this.swing, this.boom, this.stick, this.bucket];
        const cur = [...prev];
        [this.swing, this.boom, this.stick, this.bucket] = cur;
        this.applyArm();
        let base = probe();
        for (const j of [3, 2, 1, 0]) {
          const trial = [...cur];
          trial[j] = want[j];
          [this.swing, this.boom, this.stick, this.bucket] = trial;
          this.applyArm();
          const pv = probe();
          if (pv <= maxPen || pv <= base + 1e-4) {
            cur[j] = want[j];
            base = pv;
          }
        }
        [this.swing, this.boom, this.stick, this.bucket] = cur;
      } else {
        // material lunak: dorongan berlebih ke dalam tanah ditahan (boom turun, stick julur, swing)
        this.swing = prev[0];
        if (this.boom < prev[1]) this.boom = prev[1];
        if (this.stick > prev[2]) this.stick = prev[2];
      }
      this.applyArm();
      stalled = true;
      this.lastBlock += 'dig ';
    }
    // Pencegah tabrakan 3D bucket & stick terhadap kabin, kanopi, dan dinding bak Haul Truck
    if (this.hitsAnyTruck(all)) {
      // Tabrakan dengan truk: uji tiap sendi satu per satu dari pose sebelumnya (boom naik dulu) — terima hanya gerak
      // yang tidak menabrak (atau, bila sudah menempel, yang membawa keluar) → lengan mengangkat lalu berayun keluar, tak terkunci.
      const want = [this.swing, this.boom, this.stick, this.bucket];
      const cur = [...prev];
      [this.swing, this.boom, this.stick, this.bucket] = cur;
      this.applyArm();
      const hitPrev = this.hitsAnyTruck(all);
      for (const j of [1, 2, 3, 0]) {
        const trial = [...cur];
        trial[j] = want[j];
        if (hitPrev && j === 1 && want[1] < cur[1]) continue; // saat menempel, boom tidak boleh turun
        [this.swing, this.boom, this.stick, this.bucket] = trial;
        this.applyArm();
        if (!this.hitsAnyTruck(all) || hitPrev) cur[j] = want[j];
      }
      [this.swing, this.boom, this.stick, this.bucket] = cur;
      this.lastBlock += hitPrev ? 'truckIn ' : 'truck ';
      this.applyArm();
    }
    const postPerpPen = (ground.heightAt(this.tip.x, this.tip.z) - this.tip.y) * surfaceNy(this.tip.x, this.tip.z);
    // tekanan hidrolik ditahan relief valve → lengan bergetar (amplitudo naik cepat, turun pelan)
    const pushing = Math.abs(wanted[0]) + Math.abs(wanted[1]) + Math.abs(wanted[2]) + Math.abs(wanted[3]) > 1e-4;
    const tgt = stalled && pushing ? 1 : 0;
    this.shudder += (tgt - this.shudder) * Math.min(1, T * (tgt > this.shudder ? 9 : 3.5));
    this.jitterT += T;
    let throttle = this.driveCmd ? this.driveCmd.throttle : ax('KeyW', 'KeyS');
    // Cegah rantai crawler mendorong paksa ujung bucket menembus tebing batu keras
    if (maxPen < 0.25 && postPerpPen > maxPen && throttle > 0) throttle = 0;
    const input = { throttle, steer: this.driveCmd ? this.driveCmd.steer : ax('KeyD', 'KeyA') };
    for (let i = 0; i < SUBSTEPS; i++) {
      this.applyArm();
      this.armForces(dt, ground);
      this.phys.step(dt, input, ground, colliders);
    }
    // gali: ujung bucket di bawah tanah sambil menekuk → bucket terisi (hanya bila material lepas/terfragmentasi: maxPen >= 0.35 m)
    const pen = ground.heightAt(this.tip.x, this.tip.z) - this.tip.y;
    const curlRate = (this.bucket - this.prevBucket) / T;
    const dragRate = (this.prevStick - this.stick) / T;
    if (maxPen >= 0.35 && pen > 0.15 && (curlRate > 5 || dragRate > 5)) {
      this.fill = Math.min(1, this.fill + (Math.max(0, curlRate) * 1.5 + Math.max(0, dragRate) * 1.0) * D2R * T * Math.min(1, pen / 0.6));
    }
    this.prevStick = this.stick;
    // tumpah: MULUT bucket (−z lokal) menghadap ke bawah di dunia
    this.model.bucket.updateMatrixWorld(true);
    const mouthY = _mouth.set(0, 0, -1).transformDirection(this.model.bucket.matrixWorld).y;
    if (this.fill > 0 && mouthY < -0.25) {
      // makin menghadap bawah makin deras (bucket penuh tumpah ±1 s saat terbuka penuh)
      const out = Math.min(this.fill, (0.4 + 1.6 * Math.min(1, (-mouthY - 0.25) / 0.6)) * T);
      this.fill -= out;
      for (const v of all) {
        if (v instanceof WheeledVehicle && v.bedContains(this.tip)) {
          v.phys.setPayload(Math.min(36000, v.phys.payload + out * EXC_MASS.loadMax));
          break;
        }
      }
    }
    this.prevBucket = this.bucket;
  }
  private applyArm() {
    const m = this.model;
    m.house.rotation.y = this.swing;
    m.boom.rotation.x = -this.boom * D2R;
    m.stick.rotation.x = -this.stick * D2R;
    m.bucket.rotation.x = this.bucket * D2R; // + = tekuk ke arah mesin, − = buka/curah (ROM −170…+5)
    const b = this.phys.body;
    m.root.position.copy(b.pos);
    m.root.quaternion.copy(b.quat);
    m.bucketTip(this.tip);
  }
  private hitsAnyTruck(all: Vehicle[]): boolean {
    const m = this.model;
    m.root.updateMatrixWorld(true);
    const probePts: THREE.Vector3[] = [
      this.tip.clone(),
      new THREE.Vector3(0, -0.85, 0.55).applyMatrix4(m.bucket.matrixWorld),
      new THREE.Vector3(0.88, -0.65, 0.45).applyMatrix4(m.bucket.matrixWorld),
      new THREE.Vector3(-0.88, -0.65, 0.45).applyMatrix4(m.bucket.matrixWorld),
      new THREE.Vector3(0, 0, 0).applyMatrix4(m.bucket.matrixWorld),
    ];
    for (const v of all) {
      if (!(v instanceof WheeledVehicle) || v.kind !== 'truck') continue;
      v.model.root.updateMatrixWorld(true);
      for (const wp of probePts) {
        _v.copy(wp);
        v.model.root.worldToLocal(_v);
        if (Math.abs(_v.x) > 2.48 || _v.z < -4.65 || _v.z > 4.85 || _v.y > 4.85 || _v.y < 0.2) continue;
        // Area kabin & kanopi pelindung depan (z > 1.35): padat penuh sampai y = 4.85 m!
        if (_v.z > 1.35) return true;
        // Lantai bak dalam (y < 2.25) atau dinding samping bak (|x| > 1.72, y < 4.15)
        if (_v.y < 2.25) return true;
        if (Math.abs(_v.x) > 1.72 && _v.y < 4.15) return true;
      }
    }
    return false;
  }
  /** Momen berat (Nm) stick + bucket + muatan + boom terhadap kaki boom (jarak horizontal). */
  private armMoment() {
    const m = this.model;
    m.root.updateMatrixWorld(true);
    const piv = new THREE.Vector3(0, 0, 0).applyMatrix4(m.boom.matrixWorld);
    const hd = (o: THREE.Object3D, x: number, y: number, z: number) => {
      const p = new THREE.Vector3(x, y, z).applyMatrix4(o.matrixWorld);
      return Math.hypot(p.x - piv.x, p.z - piv.z);
    };
    return 9.81 * (EXC_MASS.boom * hd(m.boom, 0, 0.1, 3.5) + EXC_MASS.stick * hd(m.stick, 0, 0, 1.5) + (EXC_MASS.bucket + this.fill * EXC_MASS.loadMax) * hd(m.bucket, BUCKET_COM.x, BUCKET_COM.y, BUCKET_COM.z));
  }
  private lastMoment = 0;
  private lastTip = 0;
  /**
   * Rasio momen guling (lengan + bucket + muatan di luar garis guling) terhadap momen penahan (badan + counterweight)
   * di arah lengan. Garis guling = roller rantai (±gauge/2 ke samping, ±contactLen/2 ke depan/belakang).
   */
  tipRatio() {
    const m = this.model;
    m.root.updateMatrixWorld(true);
    const c = new THREE.Vector3(0, 0, 0).applyMatrix4(m.house.matrixWorld);
    const pBucket = BUCKET_COM.clone().applyMatrix4(m.bucket.matrixWorld);
    // arah lengan (horizontal) relatif undercarriage
    const inv = new THREE.Matrix4().copy(m.under.matrixWorld).invert();
    const bl = pBucket.clone().applyMatrix4(inv);
    const phi = Math.atan2(bl.x, bl.z);
    const halfL = EXC_SPEC.contactLen / 2;
    const halfW = EXC_SPEC.gauge / 2;
    const dT = Math.min(halfL / Math.max(1e-3, Math.abs(Math.cos(phi))), halfW / Math.max(1e-3, Math.abs(Math.sin(phi))));
    const dir = new THREE.Vector3(Math.sin(phi), 0, Math.cos(phi)).transformDirection(m.under.matrixWorld);
    dir.y = 0;
    dir.normalize();
    const r = (o: THREE.Object3D, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(o.matrixWorld).sub(c).dot(dir);
    const tip =
      EXC_MASS.boom * (r(m.boom, 0, 0.1, 3.5) - dT) +
      EXC_MASS.stick * (r(m.stick, 0, 0, 1.5) - dT) +
      (EXC_MASS.bucket + this.fill * EXC_MASS.loadMax) * (r(m.bucket, BUCKET_COM.x, BUCKET_COM.y, BUCKET_COM.z) - dT);
    const base = this.phys.body.mass;
    const hold = base * dT + EXC_MASS.cw * (dT - r(m.house, 0, 0.75, -3.1));
    return tip / Math.max(1, hold);
  }

  /** Berat lengan & counterweight di posisi sebenarnya + kontak bucket–tanah (bisa mengangkat badan alat). */
  private armForces(dt: number, ground: GroundQuery) {
    const m = this.model;
    const ex = this.phys.extra;
    ex.length = 0;
    m.root.updateMatrixWorld(true);
    const pt = (o: THREE.Object3D, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(o.matrixWorld);
    const grav = (kg: number, p: THREE.Vector3) => ex.push({ f: new THREE.Vector3(0, -kg * 9.81, 0), p });
    grav(EXC_MASS.cw, pt(m.house, 0, 0.75, -3.1));
    grav(EXC_MASS.boom, pt(m.boom, 0, 0.1, 3.5));
    grav(EXC_MASS.stick, pt(m.stick, 0, 0, 1.5));
    grav(EXC_MASS.bucket + this.fill * EXC_MASS.loadMax, pt(m.bucket, BUCKET_COM.x, BUCKET_COM.y, BUCKET_COM.z));
    const gy = ground.heightAt(this.tip.x, this.tip.z);
    const pen = gy - this.tip.y;
    const vy = (this.tip.y - this.prevTipY) / dt;
    this.prevTipY = this.tip.y;
    if (pen > 0) {
      // Hitung normal permukaan 3D dan penetrasi tegak lurus bidang agar kontak tebing miring mendorong keluar normal
      // permukaan (tidak mengangkat sasis 70 ton ke atas seperti dongkrak vertikal!)
      const e = 0.5;
      const hx = ground.heightAt(this.tip.x + e, this.tip.z) - ground.heightAt(this.tip.x - e, this.tip.z);
      const hz = ground.heightAt(this.tip.x, this.tip.z + e) - ground.heightAt(this.tip.x, this.tip.z - e);
      const invL = 1 / Math.hypot(hx, 2 * e, hz);
      const nx = -hx * invL;
      const ny = 2 * e * invL;
      const nz = -hz * invL;
      const perpPen = pen * ny;
      const soil = 4.2e4 * Math.min(perpPen, 1.4);
      const f = Math.min(1.35e5, Math.max(0, soil - 3.5e4 * vy * ny));
      ex.push({ f: new THREE.Vector3(nx * f, ny * f, nz * f), p: this.tip.clone() });
    }
  }
  sync() {
    this.applyArm();
    const m = this.model;
    if (this.shudder > 1e-3) {
      const j = stallJitter(this.jitterT, this.shudder);
      m.house.rotation.y += j[0];
      m.boom.rotation.x -= j[1] * D2R;
      m.stick.rotation.x -= j[2] * D2R;
      m.bucket.rotation.x += j[3] * D2R;
    }
    m.updateCylinders();
    m.bucketLoad.visible = this.fill > 0.04;
    m.bucketLoad.scale.set(1.05, 0.2 + 0.5 * this.fill, 0.85);
    const dists = [this.phys.distL, this.phys.distR];
    m.tracks.forEach((t, i) => {
      const d = dists[i];
      const map = t.mat.map!;
      map.offset.x = d * map.repeat.x;
      if (t.mat.bumpMap) t.mat.bumpMap.offset.x = map.offset.x;
      t.spinners.forEach((s, j) => (s.rotation.x = d / (j < 2 ? EXC.trackH / 2 : 0.15)));
    });
    m.beacon.visible = true;
  }
  get access() {
    return this.model.access;
  }
  steerVis() {
    return 0;
  }
  stickVis(): [number, number, number, number] {
    return this.axes;
  }
  /** turun: rantai berhenti & house diputar lurus ke depan (kabin di atas rantai kiri, seperti operator sungguhan) */
  prepareExit(dt: number) {
    this.axes = [0, 0, 0, 0];
    let d = Math.atan2(Math.sin(this.swing), Math.cos(this.swing));
    const stepA = this.swingRate * dt;
    if (Math.abs(d) > stepA) {
      this.swing -= Math.sign(d) * stepA;
      d = Math.atan2(Math.sin(this.swing), Math.cos(this.swing));
    } else this.swing -= d;
    this.applyArm();
    return Math.abs(d) < 1e-3 && Math.abs(this.phys.beltL) + Math.abs(this.phys.beltR) < 0.02;
  }
  tunables(): VehicleTunable[] {
    const S = this.phys.spec;
    return [
      { key: 'travel', label: 'Kecepatan jalan', min: 1, max: 7, step: 0.1, unit: 'km/h', get: () => S.maxSpeed * 3.6, set: (v) => (S.maxSpeed = v / 3.6) },
      { key: 'swing', label: 'Kecepatan swing', min: 2, max: 12, step: 0.5, unit: 'rpm', get: () => (this.swingRate * 60) / (2 * Math.PI), set: (v) => (this.swingRate = (v * 2 * Math.PI) / 60) },
      { key: 'boom', label: 'Laju boom', min: 8, max: 50, step: 1, unit: '°/s', get: () => this.boomRate, set: (v) => (this.boomRate = v) },
      { key: 'stick', label: 'Laju stick', min: 8, max: 60, step: 1, unit: '°/s', get: () => this.stickRate, set: (v) => (this.stickRate = v) },
      { key: 'bucket', label: 'Laju bucket', min: 15, max: 100, step: 1, unit: '°/s', get: () => this.bucketRate, set: (v) => (this.bucketRate = v) },
      { key: 'grip', label: 'Cengkeram rantai', min: 0.4, max: 1.2, step: 0.05, unit: 'μ', get: () => S.muLong, set: (v) => (S.muLong = v) },
    ];
  }
  heading() {
    return this.phys.body.heading();
  }
  speed() {
    return this.phys.speed;
  }
  position() {
    return this.phys.body.pos;
  }
  hud(): VehicleHud {
    return {
      label: this.label,
      kind: 'excavator',
      speedKmh: Math.abs(this.phys.speed) * 3.6,
      gear: Math.abs(this.phys.beltL - this.phys.beltR) > 0.2 ? 'BELOK' : 'JALAN',
      rpm: 1800,
      payloadT: (this.fill * EXC_MASS.loadMax) / 1000,
      extra: `Boom ${Math.round(this.boom)}° · Stick ${Math.round(this.stick)}° · Bucket ${Math.round(this.bucket)}° · LMI ${Math.round(this.lastTip * 100)}%`,
      hint: 'W/S jalan · A/D belok · I/K boom · J/L swing · U/O stick · N/M bucket · E turun',
    };
  }
}
/** Titik lambung bucket (lokal bucket) untuk uji tembus batuan keras. */
const _mouth = new THREE.Vector3();
const BUCKET_PROBES = [new THREE.Vector3(0, -0.85, 0.55), new THREE.Vector3(0.85, -0.65, 0.45), new THREE.Vector3(-0.85, -0.65, 0.45), new THREE.Vector3(0, -0.2, 0.9), new THREE.Vector3(0.8, -1.05, -0.55), new THREE.Vector3(-0.8, -1.05, -0.55)];
function clamp(x: number, a: number, b: number) {
  return Math.max(a, Math.min(b, x));
}

/* ═══════════════════════ Manajer ═══════════════════════ */
export interface VehicleSpawn {
  kind: VehicleKind;
  x: number;
  z: number;
  headingDeg: number;
  label?: string;
  customWheeled?: {
    build: () => CustomWheeledModel;
    spec: WheeledSpec;
    camH: number;
    camDist: number;
  };
}
export class VehicleManager {
  vehicles: Vehicle[] = [];
  driving: Vehicle | null = null;
  private keys = new Set<Code>();
  private group = new THREE.Group();
  /** input hanya diteruskan saat pengemudi sudah duduk & kamera tidak dalam mode spectator (diatur engine tiap frame) */
  inputEnabled = false;
  private kd = (e: KeyboardEvent) => {
    if (!this.driving || !this.inputEnabled) return;
    const t = e.target as HTMLElement | null;
    const tag = t?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if ((CODES as readonly string[]).includes(e.code)) {
      this.keys.add(e.code as Code);
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    }
  };
  private ku = (e: KeyboardEvent) => {
    this.keys.delete(e.code as Code);
  };
  private blur = () => this.keys.clear();

  constructor(
    private scene: THREE.Scene,
    private ground: GroundQuery,
    spawns: VehicleSpawn[],
    public colliders: StaticCollider[] = []
  ) {
    this.group.name = 'Vehicles';
    scene.add(this.group);
    let n = 0;
    for (const s of spawns) {
      const h = s.headingDeg * D2R;
      const id = `veh${n++}`;
      let v: Vehicle;
      if (s.customWheeled) {
        v = new WheeledVehicle(
          id,
          'pickup',
          s.label ?? s.customWheeled.spec.name,
          s.customWheeled.build(),
          s.customWheeled.spec,
          s.x,
          s.z,
          h,
          ground,
          s.customWheeled.camH,
          s.customWheeled.camDist
        );
      } else if (s.kind === 'truck') {
        v = new WheeledVehicle(id, 'truck', s.label ?? 'Haul Truck 40 t', buildHaulTruck((s.label ?? 'HT 07').replace(/^.*?([A-Z]+)-?(\d+)$/, '$1 $2')), TRUCK_SPEC, s.x, s.z, h, ground, 3.2, 17);
      } else if (s.kind === 'pickup') {
        v = new WheeledVehicle(id, 'pickup', s.label ?? 'Pickup 4×4', buildPickup(), PICKUP_SPEC, s.x, s.z, h, ground, 1.5, 7.5);
      } else {
        v = new ExcavatorVehicle(id, s.label ?? 'Excavator 70 t', buildExcavator(), s.x, s.z, h, ground);
      }
      this.group.add(v.root);
      this.vehicles.push(v);
      v.sync();
      this.home.set(v, [v.root.position.clone(), v.root.quaternion.clone()]);
    }
    window.addEventListener('keydown', this.kd);
    window.addEventListener('keyup', this.ku);
    window.addEventListener('blur', this.blur);
  }

  setVisible(v: boolean) {
    this.group.visible = v;
  }

  /** Titik awal naik (dunia, di tanah) dari jalur naik model. */
  boardPoint(v: Vehicle, out = new THREE.Vector3()) {
    const k0 = v.access.board[0];
    v.access.frame.updateWorldMatrix(true, false);
    return out.set(k0.pelvis[0], k0.feet[0][1], k0.pelvis[2]).applyMatrix4(v.access.frame.matrixWorld);
  }
  /** Kendaraan terdekat yang titik naiknya dalam jangkauan. */
  nearest(px: number, pz: number, maxD = 4.0): Vehicle | null {
    let best: Vehicle | null = null;
    let bd = maxD;
    for (const v of this.vehicles) {
      const d = this.boardPoint(v, _w);
      const dist = Math.hypot(d.x - px, d.z - pz);
      if (dist < bd) {
        bd = dist;
        best = v;
      }
    }
    return best;
  }
  byId(id: string | null) {
    return this.vehicles.find((v) => v.id === id) ?? null;
  }
  /** Kendaraan mulai dikendalikan (pengemudi sudah duduk). */
  enter(v: Vehicle) {
    this.driving = v;
    this.keys.clear();
  }
  /** Lepas kendali (mulai turun). */
  release() {
    this.driving = null;
    this.keys.clear();
  }
  step(dt: number) {
    for (const v of this.vehicles) {
      const active = v === this.driving && this.inputEnabled;
      v.step(dt / SUBSTEPS, active ? this.keys : null, this.ground, this.colliders, this.vehicles);
    }
  }
  sync() {
    for (const v of this.vehicles) v.sync();
  }
  private home = new Map<Vehicle, [THREE.Vector3, THREE.Quaternion]>();
  /** Tampilkan semua kendaraan di posisi parkir asalnya tanpa mengubah fisikanya. */
  park() {
    for (const v of this.vehicles) {
      const at = this.home.get(v);
      if (!at) continue;
      v.root.position.copy(at[0]);
      v.root.quaternion.copy(at[1]);
    }
  }
  /** Titik bidik kamera saat mengemudi. */
  cameraTarget(out: THREE.Vector3) {
    const v = this.driving;
    if (!v) return out;
    v.root.updateMatrixWorld(true);
    return out.set(0, v.camH, 0).applyMatrix4(v.root.matrixWorld);
  }
  hud(): VehicleHud | null {
    return this.driving ? this.driving.hud() : null;
  }
  dispose() {
    window.removeEventListener('keydown', this.kd);
    window.removeEventListener('keyup', this.ku);
    window.removeEventListener('blur', this.blur);
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
    });
  }
}
