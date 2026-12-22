import * as THREE from 'three';
import { BODY_R, GAIT, Locomotion } from '../../sim/locomotion';
import { Rig } from '../../sim/rig';
import { HorseLocomotion, MAX_HORSE_STEP_UP } from '../../sim/horseLocomotion';
import { HorseMountController } from '../../sim/horseRider';
import type { HorseModel, HorseLocoIKParams } from '../../sim/horseModel';
import type { Terrain } from '../../sim/terrain';
import { blendWorldPoses, captureWorldPose, copyWorldPose, createWorldPose, type WorldPose } from '../../sim/worldPose';
import { HORSE_FLOATS, HUMAN_FLOATS, lerpPacked, packHorse, packHuman, TAKE_FPS, unpackHorse } from './takes';
import type { HorseIKParams } from './animRig';

const SUBSTEPS = 5;
const DT = 1 / (SUBSTEPS * TAKE_FPS);

/** Jam pratinjau dan take sama. Satu seretan memakai simulasi sendiri tanpa memindahkan pemain Playtest. */
abstract class DragMotion {
  readonly target = new THREE.Vector3();
  protected idle = true;
  protected moved = false;
  protected stalled = 0;
  private lastTime = 0;

  constructor(protected terrain: Terrain, private speed: number) {}

  protected abstract origin(): { x: number; z: number; ground: number };
  protected abstract command(x: number, z: number, speed: number, y: number): void;
  protected abstract stepFrame(): void;
  protected readonly horse: boolean = false;

  aim(x: number, z: number, now: number) {
    const l = this.origin();
    const dx = x - l.x, dz = z - l.z;
    const length = Math.hypot(dx, dz);
    if (!Number.isFinite(length)) return;
    const distance = Math.min(length, this.speed * 8);
    const n = Math.ceil(distance / (BODY_R * 0.4));
    const step = this.horse ? MAX_HORSE_STEP_UP : GAIT.maxClimb;
    let y = l.ground;
    let tx = l.x, tz = l.z;
    for (let i = 1; i <= n; i++) {
      const t = (distance / length) * (i / n);
      const px = l.x + t * dx, pz = l.z + t * dz;
      const h = this.terrain.heightAt(px, pz, y);
      const radius = this.horse ? 0.43 : BODY_R + 0.04;
      // Periksa dada dan moncong secara terpisah, termasuk ketika mendekati tembok tipis.
      const fx = this.horse ? px + 0.36 * dx / length : px;
      const fz = this.horse ? pz + 0.36 * dz / length : pz;
      if (!Number.isFinite(h) || Math.abs(h - y) > step ||
          this.terrain.collideCircle(fx, fz, radius, undefined, y).hit ||
          this.terrain.collideElevatedBoxes(fx, fz, this.horse ? radius : BODY_R, y, step).hit) break;
      if (this.horse) {
        const nx = px + 0.89 * dx / length, nz = pz + 0.89 * dz / length;
        if (this.terrain.collideCircle(nx, nz, 0.28, undefined, y).hit ||
            this.terrain.collideElevatedBoxes(nx, nz, 0.28, y, step, undefined, 2).hit) break;
      }
      tx = px;
      tz = pz;
      y = h;
    }
    if (Math.hypot(tx - this.target.x, tz - this.target.z) < 0.015) return;
    this.target.set(tx, y, tz);
    if (this.idle) this.lastTime = now;
    this.idle = false;
    this.stalled = 0;
    this.command(tx, tz, this.speed, y);
  }

  preview(now: number) {
    if (this.idle) return;
    const n = Math.min(6, Math.floor((now - this.lastTime) * TAKE_FPS / 1000));
    if (n <= 0) return;
    this.lastTime += n * 1000 / TAKE_FPS;
    this.advance(n);
  }

  finish() {
    this.advance(TAKE_FPS * (this.horse ? 18 : 12));
    return this.moved;
  }

  protected advance(count: number) {
    const ref = this.terrain.refY;
    try {
      for (let i = 0; i < count && !this.idle; i++) this.stepFrame();
    } finally {
      this.terrain.refY = ref;
    }
  }
}

export class ProceduralMove extends DragMotion {
  private readonly loco: Locomotion;
  private readonly rig: Rig;
  private raw = createWorldPose();
  private start: WorldPose;
  readonly pose = createWorldPose();
  readonly samples: number[] = [];

  constructor(terrain: Terrain, start: WorldPose, pace: 'walk' | 'run') {
    super(terrain, pace === 'walk' ? 1.55 : 4.2);
    this.start = copyWorldPose(createWorldPose(), start);
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(start.torsoQ);
    const ref = terrain.refY;
    try {
      this.loco = new Locomotion(terrain);
      this.loco.reset(start.pelvis.x, start.pelvis.z, Math.atan2(fwd.x, fwd.z), start.groundY);
      this.rig = new Rig(this.loco);
    } finally {
      terrain.refY = ref;
    }
    this.target.set(start.pelvis.x, start.groundY, start.pelvis.z);
    copyWorldPose(this.pose, start);
    packHuman(start, this.samples);
  }

  get frames() {
    return this.samples.length / HUMAN_FLOATS;
  }

  protected origin() {
    return { x: this.loco.x, z: this.loco.z, ground: this.loco.groundS.value };
  }

  protected command(x: number, z: number, speed: number, y: number) {
    this.loco.moveTo(x, z, speed, false, y);
  }

  protected stepFrame() {
    const l = this.loco;
    const x = l.x, z = l.z;
    for (let tick = 0; tick < SUBSTEPS; tick++) {
      l.step(DT);
      this.rig.update(DT);
    }
    captureWorldPose(l, this.rig, this.raw);
    if (this.frames < 5) blendWorldPoses(this.start, this.raw, this.frames / 5, this.pose);
    else copyWorldPose(this.pose, this.raw);
    packHuman(this.pose, this.samples);
    if (Math.hypot(l.x - this.start.pelvis.x, l.z - this.start.pelvis.z) > 0.015) this.moved = true;
    this.stalled = Math.hypot(l.x - x, l.z - z) < 0.0005 ? this.stalled + 1 : 0;
    if (this.stalled === 12) l.stopCommand();
    this.idle = (l.state === 'idle' && this.stalled >= 3) || this.stalled > TAKE_FPS * 2;
  }
}

export type HorsePace = 'walk' | 'trot' | 'canter' | 'gallop';
export const HORSE_PACES: Record<HorsePace, { label: string; speed: number }> = {
  walk: { label: 'Jalan', speed: 1.95 },
  trot: { label: 'Trot', speed: 4.2 },
  canter: { label: 'Canter', speed: 8.65 },
  gallop: { label: 'Gallop', speed: 14 },
};

export class ProceduralHorseMove extends DragMotion {
  protected readonly horse = true;
  private readonly loco: HorseLocomotion;
  private readonly mount = new HorseMountController();
  private readonly raw = createWorldPose();
  readonly riderPose = createWorldPose();
  readonly samples: number[] = [];
  readonly riderSamples: number[] = [];
  pose: HorseIKParams;
  private settled = 0;

  constructor(terrain: Terrain, readonly horseId: string, start: HorseIKParams, readonly pace: HorsePace,
    readonly rider: { id: string; start: WorldPose; model: HorseModel } | null) {
    super(terrain, HORSE_PACES[pace].speed);
    const ref = terrain.refY;
    try {
      this.loco = new HorseLocomotion(terrain);
      this.loco.preciseTarget = true;
      this.loco.reset(start.x, start.z, start.heading, start.groundY);
      this.loco.isMountedOrBusy = !!rider;
    } finally {
      terrain.refY = ref;
    }
    this.target.set(start.x, start.groundY, start.z);
    packHorse(start, this.samples);
    this.pose = unpackHorse(this.samples, 0, start);
    if (rider) {
      copyWorldPose(this.riderPose, rider.start);
      packHuman(rider.start, this.riderSamples);
    }
  }

  protected origin() {
    return { x: this.loco.x, z: this.loco.z, ground: this.loco.groundY };
  }

  protected command(x: number, z: number, speed: number) {
    this.settled = 0;
    this.loco.moveTo(x, z, speed, 0.035);
  }

  protected advance(count: number) {
    if (this.idle) return;
    // Gunakan pelana dan sanggurdi kuda terpilih untuk IK penunggang, lalu pulihkan model tampilan.
    const model = this.rider?.model;
    const shown = model?.lastIK;
    const base = model?.lastBaseIK;
    try {
      super.advance(count);
    } finally {
      if (model && shown) {
        model.applyLocomotionWorldIK(shown);
        model.lastBaseIK = base ?? null;
      }
    }
  }

  protected stepFrame() {
    const l = this.loco;
    const x = l.x, z = l.z;
    for (let tick = 0; tick < SUBSTEPS; tick++) l.step(DT);
    const s = l.curSnap;
    const frame = this.samples.length / HORSE_FLOATS;
    const hoovesWorld = s.hooves.map((h) => ({ ...h }));
    // Saat berakselerasi atau pindah gait, hindari kuku belakang menyusul kuku depan sisi yang sama.
    // Hanya geser kuku yang melayang. Kuku tumpu tetap terkunci di koordinat dunia.
    const sn = Math.sin(s.heading), cs = Math.cos(s.heading);
    for (let i = 0; i < 2; i++) {
      const fore = hoovesWorld[i], hind = hoovesWorld[i + 2];
      const gap = (fore.x - hind.x) * sn + (fore.z - hind.z) * cs;
      if (gap >= 0.24) continue;
      const a = Math.sin(Math.PI * l.hooves[i].swingT);
      const b = Math.sin(Math.PI * l.hooves[i + 2].swingT);
      if (a + b < 1e-5) continue;
      // Jarak minimum 17 cm, dengan transisi halus selama 7 cm di kedua sisinya.
      const deficit = 0.24 - gap;
      const shift = (deficit < 0.14 ? deficit ** 2 / 0.28 : deficit - 0.07) / (a + b);
      fore.x += a * shift * sn;
      fore.z += a * shift * cs;
      hind.x -= b * shift * sn;
      hind.z -= b * shift * cs;
    }
    const ik = { ...s, hoovesWorld };
    const t = Math.min(1, frame / 5);
    if (t < 1) {
      const blended = lerpPacked('horse', this.samples.slice(0, HORSE_FLOATS), 0, packHorse(ik), 0, t, []);
      this.pose = unpackHorse(blended, 0, ik);
    } else this.pose = ik;
    packHorse(this.pose, this.samples);
    if (this.rider) {
      const { model, start } = this.rider;
      model.applyLocomotionWorldIK(this.pose as unknown as HorseLocoIKParams);
      this.mount.computeSeatedPose(1 / TAKE_FPS, l, model, l.heading + Math.PI, this.raw);
      if (t < 1) blendWorldPoses(start, this.raw, t, this.riderPose);
      else copyWorldPose(this.riderPose, this.raw);
      packHuman(this.riderPose, this.riderSamples);
    }
    if (Math.hypot(l.x - this.samples[0], l.z - this.samples[1]) > 0.015) this.moved = true;
    const still = Math.hypot(l.x - x, l.z - z) < 0.0005 && Math.abs(l.turnRate) < 0.05;
    this.stalled = still ? this.stalled + 1 : 0;
    if (this.stalled === 12) l.stopCommand();
    this.settled = still && l.speed < 0.03 && l.hooves.every((h) => h.mode === 'stance') ? this.settled + 1 : 0;
    this.idle = this.settled >= 4 || this.stalled > TAKE_FPS * 2;
  }
}
