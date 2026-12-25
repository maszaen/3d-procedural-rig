/**
 * Rekaman lari kuda. Kuda dan penunggangnya dijalankan dengan fisika Playtest menyusuri jalur yang ditentukan film, disimpan
 * ringkas per bingkai, lalu diputar. Dipakai saat kudanya harus berada tepat di satu titik pada satu detik (menyusul kereta,
 * berhenti di tepi jurang) tapi langkah kakinya tetap sungguhan. Waktu dalam detik film, letak di dunia.
 *
 *   const plan = { fps: 24, start: { x: 0, z: 0, heading: 0 }, route: (d) => ({ x: 0, z: d }), progress: chasePace({ go: 1, at: 9, distance: 60, join: 8 }), go: 1, stop: 12, end: 15 };
 *   writeFileSync('ride.json', JSON.stringify(packRide(recordRide(new HorseModel(), terrain, plan))));
 *   const ride = unpackRide(rows), now = rideAt(ride, t * 24);
 */
import type * as THREE from 'three';
import type { Puff } from '../assets/puffs';
import { ActionMachine } from './actionMachine';
import { blendHorseSnapshots, HorseLocomotion, type HorseSnapshot } from './horseLocomotion';
import type { HorseModel } from './horseModel';
import { HorseMountController } from './horseRider';
import { Locomotion } from './locomotion';
import { clamp, lerp, smoothstep } from './mathx';
import { Rig } from './rig';
import type { Terrain } from './terrain';
import { blendBakedWorldPoses, copyWorldPose, createWorldPose, rebuildDerivedJoints, type WorldPose } from './worldPose';

export type HorseFrame = HorseSnapshot & { hoovesWorld: HorseSnapshot['hooves'] };
export interface RideFrame {
  horse: HorseFrame;
  /** Pose penunggang di pelana. */
  rider: WorldPose;
  speed: number;
  dust: { slideIntensity: number; brakeIntensity: number; gallopIntensity: number };
}
export interface RidePlan {
  fps: number;
  /** Tempat menunggu, tinggi tanahnya, dan hadapnya (radian, 0 = +z). */
  start: { x: number; z: number; y?: number; heading: number };
  /** Jalurnya: letak setelah menempuh `d` meter, boleh bergeser menurut detik t. */
  route(d: number, t: number): { x: number; z: number };
  /** Jarak tempuh yang dituju pada detik t. */
  progress(t: number): number;
  /** Detik mulai dipacu, mulai mengerem sampai berhenti, dan akhir rekaman. */
  go: number;
  stop: number;
  end: number;
  /** Laju tertinggi, m/s. */
  top?: number;
  /** Watak diamnya, 0..1. */
  persona?: number;
}

/**
 * Jarak tempuh kuda yang mengejar: lepas dari diam di detik `go`, sampai puncak, lalu tepat di detik `at` sudah menempuh
 * `distance` meter dan melaju `join` m/s, sama dengan yang dikejar. `range` = batas laju puncaknya.
 */
export function chasePace({ go, at, distance, join, range: [lo, hi] = [4, 17] }: { go: number; at: number; distance: number; join: number; range?: [number, number] }) {
  const step = 1 / 240, list: number[] = [0];
  const speed = (t: number, top: number) => {
    const u = Math.max(0, t - go);
    return lerp(top * (1 - Math.exp(-u * 0.62) * (1 + 0.62 * u)), join, smoothstep(at - 3.6, at, t));
  };
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    let d = 0;
    for (let t = go; t < at; t += step) d += speed(t, mid) * step;
    if (d < distance) lo = mid;
    else hi = mid;
  }
  let d = 0;
  for (let t = go; t < at; t += step) list.push((d += speed(t, lo) * step));
  return (t: number) => (t < go ? 0 : list[clamp(Math.round((t - go) / step), 0, list.length - 1)]);
}

/** Jalankan kudanya menurut rencana dan rekam tiap bingkai. */
export function recordRide(model: HorseModel, terrain: Terrain, { fps, start, route, progress, go, stop, end, top = 15.5, persona = 0.341 }: RidePlan) {
  const horse = new HorseLocomotion(terrain), human = new Locomotion(terrain);
  const rig = new Rig(human), act = new ActionMachine(human, rig), mount = new HorseMountController();
  horse.autonomousRoam = false;
  horse.setIdlePersona(persona);
  horse.reset(start.x, start.z, start.heading, start.y ?? 0);
  mount.setMountedImmediate(human, rig, act, horse, model);
  const frames: RideFrame[] = [];
  const STEP = 5, dt = 1 / (fps * STEP), WARM = 3 * fps * STEP;
  let along = 0;
  for (let tick = -WARM; tick <= end * fps * STEP; tick++) {
    const t = tick * dt;
    if (t < go) horse.stopCommand();
    else if (t < stop) {
      const goal = progress(t), look = 0.42;
      // Cari jarak tempuh saat ini di dekat jarak tuju.
      let best = 1e9;
      for (let d = along - 0.6; d <= along + 0.9; d += 0.05) {
        const p = route(d, t), e = Math.hypot(p.x - horse.x, p.z - horse.z);
        if (e < best) [best, along] = [e, d];
      }
      const rate = (progress(t + 0.05) - progress(t - 0.05)) / 0.1;
      const speed = clamp(rate + 1.7 * (goal - along), 0, top);
      const ahead = route(along + Math.max(1.4, speed * look), t + look);
      const dx = ahead.x - horse.x, dz = ahead.z - horse.z, n = Math.hypot(dx, dz) || 1;
      horse.setVelocityCommand((dx / n) * speed, (dz / n) * speed);
    } else if (t - dt < stop) horse.triggerSlidingStop();
    horse.step(dt);
    if (tick % STEP) continue;
    horse.applyToModel(model);
    mount.step(1 / fps, human, rig, act, horse, model, horse.heading + Math.PI);
    if (tick < 0) continue;
    const hooves = structuredClone(horse.curSnap.hooves);
    frames.push({ horse: { ...horse.curSnap, hooves, hoovesWorld: hooves }, rider: copyWorldPose(createWorldPose(), mount.curRiderPose), speed: horse.speed, dust: { ...horse.getDustTelemetry() } });
  }
  return frames;
}

/* ───────── Rekaman ringkas ───────── */

const FIELDS = ['x', 'z', 'groundY', 'heading', 'barrelY', 'bodyPitchDeg', 'bodyRollDeg', 'spineBendDeg', 'neckPitchDeg', 'neckYawDeg',
  'headPitchDeg', 'headYawDeg', 'headRollDeg', 'earPerkDeg', 'tailLiftDeg', 'tailSwishDeg', 'blink', 'stirrupSwingRad'] as const;
const K = 1e4;
/** Satu baris angka bulat per bingkai, siap disimpan sebagai JSON. */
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

/* ───────── Memutar ───────── */

/** Alat putar satu rekaman: kuda dan penunggangnya pada bingkai `f` (boleh pecahan). Isinya dipakai ulang di panggilan berikutnya. */
export function ridePlayer(ride: RideFrame[]) {
  const horse: HorseFrame = structuredClone(ride[0].horse), pose = createWorldPose();
  return (f: number) => {
    const i = Math.floor(clamp(f, 0, ride.length - 1)), j = Math.min(i + 1, ride.length - 1), u = clamp(f - i, 0, 1);
    blendHorseSnapshots(ride[i].horse, ride[j].horse, u, horse);
    return { horse, rider: blendBakedWorldPoses(ride[i].rider, ride[j].rider, u, pose) };
  };
}
/** Saat tiap kuku menapak: bingkai (pecahan), kaki 0..3, laju kuda, dan tinggi tanahnya. Untuk bunyi derap yang pas. */
export function hoofBeats(ride: RideFrame[]) {
  const beats: Array<{ f: number; leg: number; speed: number; ground: number }> = [];
  for (let i = 1; i < ride.length; i++) for (let leg = 0; leg < 4; leg++) {
    const a = ride[i - 1].horse, b = ride[i].horse, was = a.hooves[leg].y - a.groundY, is = b.hooves[leg].y - b.groundY;
    if (was > 0.03 && is <= 0.03) beats.push({ f: i - 1 + (was - 0.03) / (was - is + 1e-6), leg, speed: ride[i].speed, ground: b.groundY });
  }
  return beats;
}
/** Debu dari tiap tapak dan dari kuku yang mengerem, siap untuk `puffCloud`. Di atas `deck` meter (jembatan) tidak berdebu. `rnd` = angka acak 0..1. */
export function hoofDust(ride: RideFrame[], fps: number, rnd: () => number, deck = 1) {
  const dust: Puff[] = [];
  for (let f = 1; f < ride.length; f++) {
    const a = ride[f - 1].horse, b = ride[f].horse, run = ride[f].speed;
    if (b.groundY > deck) continue;
    b.hooves.forEach((h, i) => {
      const down = a.hooves[i].y - a.groundY > 0.03 && h.y - b.groundY <= 0.03;
      const slide = ride[f].dust.slideIntensity > 0.2 && i > 1;
      if (!slide && (!down || run < 4)) return;
      const n = slide ? 4 : 2, sn = Math.sin(b.heading), c = Math.cos(b.heading);
      for (let k = 0; k < n; k++) dust.push({
        t0: f / fps + rnd() * 0.04, life: 0.8 + rnd() * (slide ? 1.6 : 0.9), x: h.x + (rnd() - 0.5) * 0.2, y: b.groundY + 0.04, z: h.z + (rnd() - 0.5) * 0.2,
        vx: sn * run * (slide ? 0.5 : 0.16) + (rnd() - 0.5) * 1.3, vy: 0.5 + rnd() * (slide ? 1.2 : 0.8), vz: c * run * (slide ? 0.5 : 0.16) + (rnd() - 0.5) * 1.3,
        r0: 0.05, r1: (slide ? 0.55 : 0.28) + rnd() * 0.3, alpha: slide ? 0.42 : 0.26, seed: rnd(), drag: 2.6,
      });
    });
  }
  return dust;
}
