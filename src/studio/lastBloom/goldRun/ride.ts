/** Ranger: menunggu di jembatan Redrock, mengejar kereta, berlari sendiri di samping gerbong, lalu mengerem di mulut terowongan. */
import type { HorseSnapshot } from '../../../sim/horseLocomotion';
import { HorseLocomotion } from '../../../sim/horseLocomotion';
import type { HorseModel } from '../../../sim/horseModel';
import { HorseMountController } from '../../../sim/horseRider';
import { Locomotion } from '../../../sim/locomotion';
import { ActionMachine } from '../../../sim/actionMachine';
import { Rig } from '../../../sim/rig';
import type { Terrain } from '../../../sim/terrain';
import { copyWorldPose, createWorldPose, rebuildDerivedJoints, type WorldPose } from '../../../sim/worldPose';
import type * as THREE from 'three';
import { ABREAST, BACK, END, FPS, GO, LEAP, V, beside, carS, clamp, ease, lerp } from './marks';

export type HorseFrame = HorseSnapshot & { hoovesWorld: HorseSnapshot['hooves'] };
export interface RideFrame {
  horse: HorseFrame;
  /** Pose penunggang di pelana. */
  rider: WorldPose;
  speed: number;
  dust: { slideIntensity: number; brakeIntensity: number; gallopIntensity: number };
}

const START = { x: 156, z: 23 };
const ARC = { x: 118.4, z: -3, r: 26 };

/** Jarak kuda dari rel. Mula-mula di antara rel simpang dan tiang telegraf, lalu merapat setelah wesel. */
export const laneOut = (s: number, t: number) => {
  const chase = 7.2 - 4.4 * ease(84, 132, s);
  const alone = 0.55 * ease(LEAP + 0.8, LEAP + 4, t) * (1 - ease(BACK - 4.6, BACK - 1.7, t));
  return chase + alone;
};
/** Posisi pelana terhadap tengah gerbong emas (+ = ke arah lokomotif). */
export const laneRel = (t: number) =>
  0.45 - 1.6 * ease(LEAP + 1, LEAP + 5, t) + 1.6 * ease(BACK - 5, BACK - 1.8, t);

const straight = START.x - ARC.x;
const arcLen = (ARC.r * Math.PI) / 2;
const join = 28 - ARC.z; // s rel di ujung lengkung
/** Jarak tempuh dari titik tunggu sampai sejajar gerbong emas pada ABREAST. */
const meet = straight + arcLen + (carS(ABREAST) + laneRel(ABREAST) - join);

function route(d: number, t: number) {
  if (d < straight) return { x: START.x - d, z: START.z };
  if (d < straight + arcLen) {
    const a = (d - straight) / ARC.r;
    return { x: ARC.x - ARC.r * Math.sin(a), z: ARC.z + ARC.r * Math.cos(a) };
  }
  const s = join + d - straight - arcLen;
  return beside(s, laneOut(s, t));
}

/** Laju kejar: lepas dari diam, puncak, lalu menyamai kereta. Luasnya tepat `meet`. */
const pace = (() => {
  const step = 1 / 240, list: number[] = [0];
  const speed = (t: number, top: number) => {
    const up = 1 - Math.exp(-Math.max(0, t - GO) * 0.62) * (1 + 0.62 * Math.max(0, t - GO));
    return lerp(top * up, V, ease(ABREAST - 3.6, ABREAST, t));
  };
  let lo = 9, hi = 17;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    let d = 0;
    for (let t = GO; t < ABREAST; t += step) d += speed(t, mid) * step;
    if (d < meet) lo = mid;
    else hi = mid;
  }
  let d = 0;
  for (let t = GO; t < ABREAST; t += step) list.push((d += speed(t, lo) * step));
  return { top: lo, at: (t: number) => list[clamp(Math.round((t - GO) / step), 0, list.length - 1)] };
})();
export const chaseTop = pace.top;

/** Jarak tempuh yang dituju pada detik t. */
export function progress(t: number) {
  if (t < GO) return 0;
  if (t < ABREAST) return pace.at(t);
  return straight + arcLen + carS(t) + laneRel(t) - join;
}

export function bakeRide(model: HorseModel, terrain: Terrain) {
  const horse = new HorseLocomotion(terrain), human = new Locomotion(terrain);
  const rig = new Rig(human), act = new ActionMachine(human, rig), mount = new HorseMountController();
  horse.autonomousRoam = false;
  horse.setIdlePersona(0.341);
  horse.reset(START.x, START.z, -Math.PI / 2, 3.2);
  mount.setMountedImmediate(human, rig, act, horse, model);
  const frames: RideFrame[] = [];
  const STEP = 5, dt = 1 / (FPS * STEP), WARM = 3 * FPS * STEP;
  let along = 0;
  for (let tick = -WARM; tick <= END * FPS * STEP; tick++) {
    const t = tick * dt;
    if (t < GO) horse.stopCommand();
    else if (t < BACK + 0.92) {
      const goal = progress(t), look = 0.42;
      // Cari jarak tempuh saat ini di dekat jarak tuju.
      let best = 1e9;
      for (let d = along - 0.6; d <= along + 0.9; d += 0.05) {
        const p = route(d, t), e = Math.hypot(p.x - horse.x, p.z - horse.z);
        if (e < best) [best, along] = [e, d];
      }
      const rate = (progress(t + 0.05) - progress(t - 0.05)) / 0.1;
      const speed = clamp(rate + 1.7 * (goal - along), 0, 15.5);
      const ahead = route(along + Math.max(1.4, speed * look), t + look);
      const dx = ahead.x - horse.x, dz = ahead.z - horse.z, n = Math.hypot(dx, dz) || 1;
      horse.setVelocityCommand((dx / n) * speed, (dz / n) * speed);
    } else if (t - dt < BACK + 0.92) horse.triggerSlidingStop();
    horse.step(dt);
    if (tick % STEP) continue;
    horse.applyToModel(model);
    mount.step(1 / FPS, human, rig, act, horse, model, horse.heading + Math.PI);
    if (tick < 0) continue;
    const hooves = structuredClone(horse.curSnap.hooves);
    frames.push({
      horse: { ...horse.curSnap, hooves, hoovesWorld: hooves },
      rider: copyWorldPose(createWorldPose(), mount.curRiderPose),
      speed: horse.speed,
      dust: { ...horse.getDustTelemetry() },
    });
  }
  return frames;
}

/* ───────── rekaman ringkas (ride.json) ───────── */
const FIELDS = ['x', 'z', 'groundY', 'heading', 'barrelY', 'bodyPitchDeg', 'bodyRollDeg', 'spineBendDeg', 'neckPitchDeg', 'neckYawDeg',
  'headPitchDeg', 'headYawDeg', 'headRollDeg', 'earPerkDeg', 'tailLiftDeg', 'tailSwishDeg', 'blink', 'stirrupSwingRad'] as const;
const K = 1e4;
export function packRide(frames: RideFrame[]) {
  return frames.map(({ horse, rider, speed, dust }) => {
    const v = (p: THREE.Vector3) => [p.x, p.y, p.z];
    return [
      ...FIELDS.map((k) => horse[k]),
      ...horse.hooves.flatMap((h) => [h.x, h.y, h.z, h.pitchRad]),
      ...v(rider.pelvis), ...rider.torsoQ.toArray(), ...rider.headQ.toArray(),
      ...[rider.knee, rider.ankle, rider.toe, rider.elbow, rider.hand].flatMap((pair) => pair.flatMap(v)),
      speed, dust.slideIntensity, dust.gallopIntensity,
    ].map((n) => Math.round(n * K));
  });
}
export function unpackRide(rows: number[][]): RideFrame[] {
  return rows.map((row) => {
    let i = 0;
    const n = () => row[i++] / K;
    const horse = {} as HorseFrame;
    for (const k of FIELDS) horse[k] = n();
    const hooves = [0, 1, 2, 3].map(() => ({ x: n(), y: n(), z: n(), pitchRad: n() })) as HorseSnapshot['hooves'];
    horse.hooves = horse.hoovesWorld = hooves;
    const rider = createWorldPose(), v = (p: THREE.Vector3) => p.set(n(), n(), n());
    v(rider.pelvis);
    rider.torsoQ.set(n(), n(), n(), n()).normalize();
    rider.headQ.set(n(), n(), n(), n()).normalize();
    for (const pair of [rider.knee, rider.ankle, rider.toe, rider.elbow, rider.hand]) for (const p of pair) v(p);
    rider.groundY = horse.groundY;
    rebuildDerivedJoints(rider);
    return { horse, rider, speed: n(), dust: { slideIntensity: n(), gallopIntensity: n(), brakeIntensity: 0 } };
  });
}
