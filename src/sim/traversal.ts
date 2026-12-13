import * as THREE from 'three';
import type { Locomotion } from './locomotion';
import { DIM, IDLE_HIP_H } from './dims';
import { lerp, smoothstep, solveTwoBone } from './mathx';
import type { MovingFrame, Solid } from './terrain';
import { rebuildDerivedJoints, type WorldPose } from './worldPose';

type Rect = Pick<Solid, 'cx' | 'cz' | 'yaw' | 'hu' | 'hv'>;
export type Traversal = {
  kind: 'step' | 'vault' | 'mantle' | 'pull';
  frame?: MovingFrame;
  x: number; z: number; heading: number;
  startY: number; top: number; finishY: number;
  edge: number; land: number; duration: number;
};

// Interval perpotongan sinar dengan dua sumbu kotak terorientasi.
function interval(b: Rect, x: number, z: number, dx: number, dz: number) {
  const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
  const u = (x - b.cx) * c - (z - b.cz) * s;
  const v = (x - b.cx) * s + (z - b.cz) * c;
  const du = dx * c - dz * s, dv = dx * s + dz * c;
  let enter = -Infinity, exit = Infinity;
  for (const [origin, dir, r] of [[u, du, b.hu], [v, dv, b.hv]]) {
    if (Math.abs(dir) < 1e-7) {
      if (Math.abs(origin) > r) return;
    } else {
      const a = (-r - origin) / dir, b = (r - origin) / dir;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
    }
  }
  if (enter >= 0.08 && enter <= 1.37 && exit > enter) return { enter, exit };
}

export function probeTraversal(l: Locomotion, jump: number): Traversal | null {
  const { terrain, x, z, heading } = l;
  const startY = l.groundS.value, dx = Math.sin(heading), dz = Math.cos(heading);
  const arms = DIM.torsoLen - DIM.shoulderDrop + DIM.upperArm + DIM.foreArm;
  const reach = IDLE_HIP_H + jump + arms - 0.06;
  let candidate: Traversal | null = null;
  let nearest = Infinity;
  const consider = (b: Rect, h: number, what?: Solid['climb'], frame?: MovingFrame) => {
    const rise = h - startY;
    if (rise < 0.28) return;
    const hit = interval(b, x, z, dx, dz);
    if (!hit || hit.enter >= nearest) return;
    nearest = hit.enter;
    candidate = null;
    if (!what || rise > reach) return;
    const thin = what === 'fence' || (what === 'box' && hit.exit - hit.enter < 0.55);
    const landing = thin ? hit.exit + 0.57 : hit.enter + Math.min(0.63, (hit.exit - hit.enter) / 2);
    if (landing > 2.6) return;
    const tx = x + dx * landing, tz = z + dz * landing;
    const floor = terrain.heightAt(tx, tz, thin ? startY : h);
    if (Math.abs(floor - (thin ? startY : h)) > (thin ? 0.46 : 0.09)) return;
    // Pendaratan, ruang untuk pinggul dan pijakan kedua kaki.
    if (terrain.collideCircle(tx, tz, 0.33, undefined, floor).hit) return;
    for (const offset of [-0.14, 0.14]) {
      const y = terrain.heightAt(tx + dz * offset, tz - dx * offset, floor);
      if (Math.abs(y - floor) > 0.18) return;
    }
    for (const p of terrain.prims) {
      if (p.kind !== 'box' || p.y0 === undefined || p.y0 <= h || p.y0 > h + 1.78) continue;
      const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
      if (Math.abs((tx - p.cx) * c - (tz - p.cz) * s) <= p.hu + 0.24 &&
          Math.abs((tx - p.cx) * s + (tz - p.cz) * c) <= p.hv + 0.24) return;
    }
    const kind = rise <= jump ? 'step' : thin ? 'vault' : rise > 1.57 ? 'pull' : 'mantle';
    candidate = { kind, x, z, heading, startY, edge: hit.enter, top: h, land: landing, finishY: floor, frame,
      duration: (thin ? 0.78 : 0.83) + 0.29 * rise + 0.17 * hit.enter };
  };
  for (const group of [terrain.solids, ...terrain.moving.map(f => f.parts)]) {
    for (const s of group) {
      if (Math.abs(s.cx - x) > s.rad + 1.4 || Math.abs(s.cz - z) > s.rad + 1.4 || s.y0 > startY + reach) continue;
      consider(s, s.y1, s.climb, s.frame);
    }
  }
  for (const p of terrain.prims) {
    if (p.kind !== 'box' || p.tag === 'stair' || p.y0 !== undefined ||
        Math.abs(p.cx - x) > p.rad + 1.4 || Math.abs(p.cz - z) > p.rad + 1.4) continue;
    consider(p, p.h, 'box');
  }
  return candidate;
}

const pole = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0), pitch = new THREE.Quaternion();
const right = new THREE.Vector3(1, 0, 0);

/** Dorong, tangkap bibir, tumpu telapak, pindah pinggul, lalu tekuk lutut.
 * Target IK dihitung di kerangka gerbong yang sedang bergerak. */
export function traversalPose(p: Traversal, t: number, out: WorldPose) {
  const { x, z, top, startY, finishY, edge, land, heading } = p;
  const dx = Math.sin(heading), dz = Math.cos(heading);
  const vault = p.kind === 'vault', high = p.kind === 'pull' || top - startY > 1.57;
  const ease = (a: number, b: number) => smoothstep(a, b, t);
  const reach = ease(0.09, 0.35), press = ease(0.34, 0.65);
  const settle = ease(0.7, 0.93);
  const dip = 0.2 * Math.sin(Math.PI * ease(0, 0.25));
  const grip = Math.max(startY + 0.84, top - (high ? 0.77 : 0.37));
  let y = lerp(startY + IDLE_HIP_H, grip, reach) - dip;
  y = lerp(y, top + (vault ? 0.62 : 0.55), press);
  y = lerp(y, finishY + IDLE_HIP_H, settle) - 0.18 * Math.sin(Math.PI * ease(0.76, 1));
  const along = lerp(lerp(0, edge - 0.34, ease(0, 0.32)), land, ease(0.44, 0.91));
  const lean = (0.39 * ease(0, 0.24) + 0.64 * press) * (1 - ease(0.62, 0.95));
  const point = (v: THREE.Vector3, side: number, h: number, depth: number) =>
    v.set(x + dz * side + dx * depth, h, z - dx * side + dz * depth);
  point(out.pelvis, 0, y, along);
  out.torsoQ.setFromAxisAngle(up, heading).multiply(pitch.setFromAxisAngle(right, lean));
  out.headQ.setFromAxisAngle(up, heading).multiply(pitch.setFromAxisAngle(right, lean * 0.32));
  out.groundY = lerp(startY, finishY, ease(0.48, 0.88));
  rebuildDerivedJoints(out);
  for (let i = 0; i < 2; i++) {
    const side = i ? -1 : 1, lag = i * 0.12;
    const contact = ease(0.08, 0.31) * (1 - ease(0.52 + lag, 0.76 + lag));
    const hand = point(out.hand[i], side * 0.23, lerp(y - 0.14, top + 0.046, contact),
      lerp(along + 0.11, edge + 0.045, contact));
    pole.set(side * dz - dx, -0.73, -side * dx - dz);
    solveTwoBone(out.shoulder[i], hand, DIM.upperArm, DIM.foreArm, pole, out.elbow[i], hand);
    const lift = ease(0.21 + lag, 0.57 + lag);
    const tuck = Math.sin(Math.PI * ease(0.19 + lag, 0.86 + lag));
    const forward = lerp(lerp(0, edge - 0.3, reach), land, ease(0.47 + lag, 0.81 + lag));
    const footY = lerp(lerp(startY, top + 0.14, lift), finishY, ease(0.69 + lag, 0.87 + lag));
    const foot = point(out.ankle[i], side * (0.094 + 0.13 * tuck), footY + DIM.ankleH, forward);
    pole.set(dx + dz * side * tuck, 0.1, dz - dx * side * tuck);
    solveTwoBone(out.hip[i], foot, DIM.thigh, DIM.shin, pole, out.knee[i], foot);
    out.toe[i].copy(foot).addScaledVector(pole.set(dx, -0.32 * tuck, dz), DIM.footLen);
  }
  rebuildDerivedJoints(out);
}
