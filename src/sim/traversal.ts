import * as THREE from 'three';
import type { Locomotion } from './locomotion';
import { CarFrame, CARS, DECK, FAST, GUARD, REAR_BAR } from './train';
import { DIM, IDLE_HIP_H } from './dims';
import { lerp, smoothstep, solveTwoBone } from './mathx';
import type { MovingFrame, Solid } from './terrain';
import { rebuildDerivedJoints, type WorldPose } from './worldPose';

type Rect = Pick<Solid, 'cx' | 'cz' | 'yaw' | 'hu' | 'hv'>;
export type Traversal = {
  kind: 'step' | 'vault' | 'mantle' | 'pull' | 'rail' | 'grip' | 'roof';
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

// Periksa sisi yang benar sebelum dek generik. Nilai null menolak, undefined
// berarti tidak sedang menghadap akses kereta dan probe biasa boleh lanjut.
function trainAccess(l: Locomotion, reach: number): Traversal | null | undefined {
  const { x, z, terrain } = l, startY = l.groundS.value;
  for (const frame of terrain.moving) {
    if (!(frame instanceof CarFrame) || Math.hypot(x - frame.x, z - frame.z) > 9) continue;
    const { u, v } = frame.local(x, z);
    const du = Math.sin(l.heading - frame.yaw), dv = Math.cos(l.heading - frame.yaw);
    const speed = frame.speed, fast = speed >= FAST;
    const approach = { x, z };
    if (Math.abs(startY - DECK) < 0.14 && frame.passenger && Math.abs(u) <= 1.25) {
      const end = Math.sign(v);
      const index = CARS.indexOf(frame.car);
      const adjacent = CARS[index - end];
      if (adjacent && adjacent.kind !== 'flat') continue;
      const edge = Math.abs(v) - 6.76;
      // Dari dek suplai menghadap ujung gerbong atau dari balkon menghadap ke luar.
      if (edge < -0.99 || edge > 1.37 || dv * end * (edge < 0 ? 1 : -1) < 0.64) continue;
      const heading = frame.yaw + (end > 0 ? Math.PI : 0);
      const center = u * end;
      return { kind: 'roof', frame, x, z, heading, startY, edge, land: edge + 1.04,
        top: 4.455, finishY: 4.455, center, duration: 2.72 };
    }
    if (startY >= DECK - 0.14 || startY < -1) continue;
    let heading: number, edge: number, top: number, kind: Traversal['kind'];
    if (frame.car.kind === 'flat' && Math.abs(v) < 5.6 && u * du < 0 && Math.abs(du) > 0.63) {
      heading = frame.yaw - Math.sign(u) * Math.PI / 2;
      edge = Math.abs(u) - 1.36;
      kind = u > 0 ? 'grip' : 'rail';
      top = GUARD;
    } else if (frame.tail && v < -6.8 && Math.abs(u) < 1.42 && dv > 0.7) {
      heading = frame.yaw;
      const middle = Math.abs(u) < 0.66;
      if (middle && (fast || Math.abs(u) > 0.31)) return null;
      kind = middle ? 'mantle' : 'grip';
      top = middle ? DECK : REAR_BAR;
      edge = -v - (middle ? 7.24 : 6.55);
    } else continue;
    if (edge < 0.06 || edge > 1.64 || top - startY > reach) return null;
    // Arahkan kedua telapak ke satu ruas pegangan, termasuk saat
    // karakter mendekati ujung dalam/luar pegangan dari sedikit menyamping.
    const align = frame.tail && kind === 'grip'
      ? Math.sign(u) * Math.min(1.21, Math.max(0.92, Math.abs(u))) - u : 0;
    const land = edge + (frame.tail ? (kind === 'mantle' ? 1.18 : 0.57) : 0.7);
    const ax = x + Math.cos(heading) * align, az = z - Math.sin(heading) * align;
    const tx = ax + Math.sin(heading) * land, tz = az + Math.cos(heading) * land;
    if (terrain.collideCircle(tx, tz, 0.37, undefined, DECK).hit ||
        Math.abs(terrain.heightAt(tx, tz, DECK) - DECK) > 0.08) return null;
    return { kind, frame, heading, x: ax, z: az, edge, land, top, startY, finishY: DECK, approach,
      duration: (kind === 'rail' ? 2.18 : kind === 'grip' ? 1.81 : 1.38) + edge * 0.1 };
  }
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
    if (frame instanceof CarFrame && (what === 'deck' || what === 'fence')) {
      if (frame.car.kind === 'flat' || !frame.passenger || what === 'fence') return;
      const local = frame.local(x, z);
      // Hanya anak tangga samping pintu yang dapat dinaiki dari peron.
      if (Math.abs(local.v) < 5.72 || Math.abs(local.v) > 6.17 || Math.abs(local.u) < 1.52) return;
    }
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

const pole = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0), pitch = new THREE.Quaternion();
const right = new THREE.Vector3(1, 0, 0);

// Waktu kontak dan perpindahan beban dalam koordinat tepi. Sumbu +sisi
// adalah kiri karakter, sehingga kaki kanan adalah indeks 1.
const rollQ = new THREE.Quaternion(), forward = new THREE.Vector3(0, 0, 1);
const kneeTarget = new THREE.Vector3(), shinDir = new THREE.Vector3();
export function traversalPose(p: Traversal, t: number, out: WorldPose) {
  const { top, startY, finishY, edge, land, heading } = p;
  const roof = p.kind === 'roof', rail = p.kind === 'rail', grip = p.kind === 'grip';
  const vault = p.kind === 'vault', high = roof || top - startY > 1.57;
  const dx = Math.sin(heading), dz = Math.cos(heading);
  const ease = (a: number, b: number) => smoothstep(a, b, t);
  const pulse = (a: number, b: number) => Math.sin(Math.PI * ease(a, b));
  // Kaki masih menumpu di tanah sampai tolakan, kemudian ikuti bingkai pegangan.
  const catchUp = ease(0, 0.21);
  const x = lerp(p.approach?.x ?? p.x, p.x, catchUp);
  const z = lerp(p.approach?.z ?? p.z, p.z, catchUp);
  const point = (v: THREE.Vector3, side: number, h: number, depth: number) =>
    v.set(x + dz * side + dx * depth, h, z - dx * side + dz * depth);
  const wind = pulse(0, 0.19);
  const jump = ease(0.108, 0.279);
  const pull = ease(0.31, 0.49);
  const rightStep = ease(0.469, 0.637);
  const transfer = ease(0.604, 0.786);
  const arrive = ease(0.79, 0.948);
  const final = finishY + IDLE_HIP_H;
  const hang = Math.max(startY + 0.92, top - (high ? 0.735 : 0.464));
  const dip = startY + IDLE_HIP_H - 0.235 * wind;
  let y = lerp(dip, hang, jump) - (high ? 0.025 : 0.055) * pulse(0.268, 0.345);
  let depth = lerp(0, edge - 0.335, ease(0.064, 0.273));
  let lean = 0.58 * wind + 0.19 * jump + 0.57 * pull;
  let side = -0.107 * pulse(0.35, 0.67);
  let tilt = 0.21 * pulse(0.36, 0.64);
  const settle = 0.142 * pulse(0.883, 1);

  if (roof) {
    // Ambil pijakan tengah balkon untuk menjangkau bibir, lalu tarik dada.
    const step = ease(0.024, 0.154);
    depth = lerp(0, edge - 0.33, step);
    y = lerp(lerp(startY + IDLE_HIP_H, DECK + 1.41, step) - 0.108 * pulse(0.1, 0.2),
      hang, ease(0.153, 0.28)) - 0.024 * pulse(0.273, 0.342);
    y = lerp(y, top - 0.125, pull);
    y = lerp(y, top + 0.275, ease(0.45, 0.595));
    depth = lerp(depth, edge - 0.15, ease(0.414, 0.585));
    const crawl = ease(0.59, 0.822);
    depth = lerp(depth, land, crawl);
    y = lerp(y, top + 0.367, crawl);
    const stand = ease(0.819, 1);
    y = lerp(y, final, stand);
    side += (p.center ?? 0) * crawl;
    lean = (lean + 0.54 * ease(0.49, 0.645)) * (1 - stand);
  } else if (rail) {
    // Tekan kedua tangan, injak bibir dek dengan kaki kanan, pindahkan
    // beban ke kaki kiri di pagar, rapatkan kaki lalu melompat ke dalam.
    y = lerp(y, top - 0.227, pull);
    y = lerp(y, top + 0.114, rightStep);
    y = lerp(y, top + 0.68, transfer);
    depth += 0.204 * rightStep + 0.129 * transfer;
    y = lerp(y, final, arrive) + 0.181 * pulse(0.773, 0.922) - settle;
    depth = lerp(depth, land, ease(0.77, 0.942));
    side += 0.082 * pulse(0.599, 0.8);
    tilt -= 0.122 * pulse(0.61, 0.811);
    lean = (lean + 0.32 * rightStep) * (1 - ease(0.621, 0.878)) + settle * 2;
  } else {
    // Palang kiri dan buritan menggunakan tarikan langsung. Pada peti
    // tangan menahan beban sampai kaki pertama memperoleh pijakan datar.
    y = lerp(y, top - (high ? 0.215 : 0.067), pull);
    y = lerp(y, top + (vault ? 0.61 : grip ? 0.49 : 0.38), rightStep);
    const cross = ease(0.505, 0.89);
    depth = lerp(depth, land, cross);
    y = lerp(y, final, ease(0.696, 0.954)) + (vault ? 0.092 : 0.04) * pulse(0.59, 0.813) - settle;
    lean = (lean + 0.37 * rightStep) * (1 - ease(0.62, 0.927)) + settle * 2;
    if (vault) tilt += 0.42 * pulse(0.478, 0.849);
  }

  point(out.pelvis, side, y, depth);
  out.torsoQ.setFromAxisAngle(up, heading).multiply(rollQ.setFromAxisAngle(forward, tilt))
    .multiply(pitch.setFromAxisAngle(right, lean));
  out.headQ.setFromAxisAngle(up, heading).multiply(pitch.setFromAxisAngle(right, lean * 0.25));
  out.groundY = lerp(startY, finishY, ease(0.48, 0.91));
  rebuildDerivedJoints(out);
  for (let i = 0; i < 2; i++) {
    const sign = i ? -1 : 1, delay = i ? 0 : 0.089;
    const swing = pulse(0, 0.19);
    const gripAt = ease(0.107, 0.268);
    const release = roof ? ease(0.79 + delay * 0.38, 0.977) :
      rail ? ease(0.592 + delay * 0.5, 0.755) : ease(0.518 + delay * 0.5, 0.729);
    let palm = top + 0.035;
    let handDepth = edge + (rail || grip ? 0 : 0.045);
    let handSide = sign * 0.213;
    if (roof) {
      // Satu tangan tetap terkunci sewaktu yang lain menjangkau lebih jauh.
      const slide = ease(0.551 + delay, 0.734 + delay);
      handDepth += 1.28 * slide;
      handSide += (p.center ?? 0) * slide;
      palm += 0.073 * pulse(0.549 + delay, 0.733 + delay);
    }
    const hold = gripAt * (1 - release);
    const target = point(out.hand[i], lerp(side + sign * 0.208, handSide, hold),
      lerp(y - 0.199 + swing * 0.213, palm, hold),
      lerp(depth + 0.058 - swing * 0.39 + release * 0.165 * pulse(0.6, 0.942), handDepth, hold));
    pole.set(sign * dz * 0.89 - dx, -0.85, -sign * dx * 0.89 - dz);
    solveTwoBone(out.shoulder[i], target, DIM.upperArm, DIM.foreArm, pole, out.elbow[i], target);

    let footD = lerp(0, edge - 0.43, jump);
    let footY = startY, spread = 0.099;
    const raise = ease(0.307 + delay, 0.481 + delay);
    if (rail) {
      if (i === 1) {
        // Ujung telapak kanan menekan bibir dek yang menonjol di luar pagar.
        footD = lerp(footD, edge - 0.23, raise);
        footY = lerp(footY, finishY, raise);
        const follow = ease(0.628, 0.774);
        footY = lerp(footY, top, follow) + 0.052 * pulse(0.645, 0.773);
        footD = lerp(footD, edge - 0.065, follow);
        spread += 0.29 * pulse(0.268, 0.64);
      } else {
        const hook = ease(0.446, 0.628);
        footY = lerp(footY, top, hook) + 0.112 * pulse(0.51, 0.628);
        footD = lerp(footD, edge - 0.07, ease(0.559, 0.629));
        spread += 0.26 * pulse(0.411, 0.672);
      }
      footD = lerp(footD, land, ease(0.773, 0.93));
      footY = lerp(footY, finishY, ease(0.805, 0.926)) + 0.123 * pulse(0.775, 0.902);
    } else if (roof) {
      const step = ease(0.012, 0.115);
      footD = lerp(0, edge - 0.27, step);
      footY += (i ? 0.65 : 0.25) * step;
      const fold = ease(0.37 + delay, 0.575 + delay);
      footD = lerp(footD, edge - 0.34, fold);
      footY = lerp(footY, top - 0.16, fold);
      const tuck = ease(0.578 + delay, 0.829 + delay * 0.49);
      footD = lerp(footD, land, tuck);
      footY = lerp(footY, top, tuck) + 0.154 * pulse(0.545 + delay, 0.81 + delay * 0.54);
    } else {
      const lift = ease(0.282 + delay, 0.556 + delay);
      const over = ease(0.445 + delay, 0.786 + delay);
      footD = lerp(footD, land, over);
      footY = lerp(footY, top + 0.116, lift);
      footY = lerp(footY, finishY, ease(0.636 + delay, 0.83 + delay));
      spread += (vault ? 0.405 : 0.255) * pulse(0.276 + delay, 0.738 + delay);
    }
    const foot = point(out.ankle[i], sign * spread + (p.center ?? 0) * ease(0.59, 0.835),
      footY + DIM.ankleH, footD);
    pole.set(dx + dz * sign * (spread - 0.099) * 4, 0.11, dz - dx * sign * (spread - 0.099) * 4);
    if (roof && i === 1) {
      // Lutut kanan menyangga badan, tulang kering mengarah ke belakang.
      const weight = ease(0.445, 0.573) * (1 - ease(0.662, 0.795));
      point(kneeTarget, -0.17 + side, top, depth + 0.32);
      const surface = p.frame?.roof?.(kneeTarget.x, kneeTarget.z) ?? top;
      const kneeY = (Number.isFinite(surface) ? surface : top) + DIM.limbR;
      const hip = out.hip[i];
      const lateral = (kneeTarget.x - hip.x) * dz - (kneeTarget.z - hip.z) * dx;
      const reach = Math.sqrt(Math.max(0, DIM.thigh ** 2 - lateral ** 2 - (hip.y - kneeY) ** 2));
      kneeTarget.set(hip.x + lateral * dz + reach * dx, kneeY, hip.z - lateral * dx + reach * dz);
      kneeTarget.sub(hip).setLength(DIM.thigh).add(hip);
      shinDir.set(-dx, 0.035, -dz).setLength(DIM.shin);
      foot.lerp(shinDir.add(kneeTarget), weight);
      pole.lerp(kneeTarget.sub(out.hip[i]), weight);
    }
    solveTwoBone(out.hip[i], foot, DIM.thigh, DIM.shin, pole, out.knee[i], foot);
    const tuck = pulse(0.153, 0.566) * (1 - ease(0.32, 0.47));
    out.toe[i].copy(foot).addScaledVector(pole.set(dx, -tuck, dz).normalize(), DIM.footLen);
  }
  rebuildDerivedJoints(out);
}
