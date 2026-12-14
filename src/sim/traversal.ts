import type { Locomotion } from './locomotion';
import { CarFrame } from './train';
import { trainAccess, type FootBoarding } from './trainBoarding';
import { saddleFlight, type Launch } from './saddleTransfer';
import { boardingPose, ContactPose, roofPose } from './boardingPose';
import { DIM, IDLE_HIP_H } from './dims';
import { lerp, smoothstep } from './mathx';
import type { MovingFrame, Solid } from './terrain';
import { rebuildDerivedJoints, type WorldPose } from './worldPose';

type Rect = Pick<Solid, 'cx' | 'cz' | 'yaw' | 'hu' | 'hv'>;
export type Traversal = {
  kind: 'step' | 'vault' | 'mantle' | 'pull' | 'rail' | 'grip' | 'roof' | 'balcony' | 'horseLeap';
  board?: FootBoarding;
  launch?: Launch;
  approach?: { x: number; z: number };
  center?: number;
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
  const access = trainAccess(l, reach);
  if (access !== undefined) return access;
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
    // Tangga, pagar dan bukaan buritan sudah dinilai di trainAccess.
    if (frame instanceof CarFrame && what !== 'box') return;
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
    candidate = { kind, x, z, heading, approach: frame ? { x, z } : undefined, startY, edge: hit.enter, top: h, land: landing, finishY: floor, frame,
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

export function traversalPose(p: Traversal, t: number, out: WorldPose) {
  const { top, startY, finishY, edge, land, heading } = p;
  if (p.launch) return saddleFlight(p, t, out);
  if (p.board) return boardingPose(p, t, out);
  if (p.kind === 'roof') return roofPose(p, t, out);
  const vault = p.kind === 'vault', high = top - startY > 1.57;
  const ease = (a: number, b: number) => smoothstep(a, b, t);
  const pulse = (a: number, b: number) => Math.sin(Math.PI * ease(a, b));
  // Kaki masih menumpu di tanah sampai tolakan, kemudian ikuti bingkai pegangan.
  const catchUp = ease(0, 0.21);
  const x = lerp(p.approach?.x ?? p.x, p.x, catchUp);
  const z = lerp(p.approach?.z ?? p.z, p.z, catchUp);
  const body = new ContactPose(out, x, z, heading);
  const wind = pulse(0, 0.19);
  const jump = ease(0.108, 0.279);
  const pull = ease(0.31, 0.49);
  const rightStep = ease(0.469, 0.637);
  const final = finishY + IDLE_HIP_H;
  const hang = Math.max(startY + 0.92, top - (high ? 0.735 : 0.464));
  const dip = startY + IDLE_HIP_H - 0.235 * wind;
  let y = lerp(dip, hang, jump) - (high ? 0.025 : 0.055) * pulse(0.268, 0.345);
  let depth = lerp(0, edge - 0.335, ease(0.064, 0.273));
  let lean = 0.58 * wind + 0.19 * jump + 0.57 * pull;
  const side = -0.107 * pulse(0.35, 0.67);
  let tilt = 0.21 * pulse(0.36, 0.64);
  const settle = 0.142 * pulse(0.883, 1);

  // Pada peti, tangan menahan beban sampai kaki pertama memperoleh pijakan datar.
  y = lerp(y, top - (high ? 0.215 : 0.067), pull);
  y = lerp(y, top + (vault ? 0.61 : 0.38), rightStep);
  const cross = ease(0.505, 0.89);
  depth = lerp(depth, land, cross);
  y = lerp(y, final, ease(0.696, 0.954)) + (vault ? 0.092 : 0.04) * pulse(0.59, 0.813) - settle;
  lean = (lean + 0.37 * rightStep) * (1 - ease(0.62, 0.927)) + settle * 2;
  if (vault) tilt += 0.42 * pulse(0.478, 0.849);
  body.root(side, y, depth, lean, tilt);
  out.groundY = lerp(startY, finishY, ease(0.48, 0.91));
  for (let i = 0; i < 2; i++) {
    const sign = i ? -1 : 1, delay = i ? 0 : 0.089;
    const swing = pulse(0, 0.19);
    const gripAt = ease(0.107, 0.268);
    const release = ease(0.518 + delay * 0.5, 0.729);
    const hold = gripAt * (1 - release);
    body.arm(i, side * (1 - hold) + sign * 0.213,
      lerp(y - 0.199 + swing * 0.213, top + 0.035, hold),
      lerp(depth + 0.058 - swing * 0.39 + release * 0.165 * pulse(0.6, 0.942), edge + 0.045, hold));
    let footD = lerp(0, edge - 0.43, jump);
    let footY = startY, spread = 0.099;
    const lift = ease(0.282 + delay, 0.556 + delay);
    const over = ease(0.445 + delay, 0.786 + delay);
    footD = lerp(footD, land, over);
    footY = lerp(footY, top + 0.116, lift);
    footY = lerp(footY, finishY, ease(0.636 + delay, 0.83 + delay));
    spread += (vault ? 0.405 : 0.255) * pulse(0.276 + delay, 0.738 + delay);
    body.leg(i, sign * spread, footY, footD, (spread - 0.099) * 4,
      pulse(0.153, 0.566) * (1 - ease(0.32, 0.47)));
  }
  rebuildDerivedJoints(out);
}
