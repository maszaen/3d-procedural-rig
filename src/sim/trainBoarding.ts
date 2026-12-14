import { clamp, smoothstep } from './mathx';
import { CarFrame, CARS, DECK, FAST, GUARD, LOW_GRAB, REAR_BAR } from './train';
import type { Locomotion } from './locomotion';
import type { Terrain } from './terrain';
import type { Traversal } from './traversal';

// Semua target ada di ruang gerbong. +u kiri menghadap lokomotif, +v ke depan.
export function carPoint(f: CarFrame, u: number, v: number) {
  const s = Math.sin(f.yaw), c = Math.cos(f.yaw);
  return { x: f.x + u * c + v * s, z: f.z - u * s + v * c };
}

export function clearDeck(terrain: Terrain, f: CarFrame, u: number, v: number) {
  const { x, z } = carPoint(f, u, v);
  return !terrain.collideCircle(x, z, 0.37, undefined, DECK).hit &&
    Math.abs(terrain.heightAt(x, z, DECK) - DECK) < 0.08;
}

// Sisi bermuatan hanya boleh dipanjat di sela barang. Cari titik kosong
// terdekat, termasuk bila pelompat datang sedikit serong.
export function supplyLanding(t: Terrain, f: CarFrame, side: number, v: number, adjust: number) {
  const reach = clamp(v, -5.28, 5.28);
  for (let i = 0; i <= Math.ceil(adjust / 0.09); i++) {
    for (const sign of [-1, 1]) {
      const q = reach + sign * i * 0.09;
      if (Math.abs(q) > 5.28 || Math.abs(v - q) > adjust + 1e-6) continue;
      if (clearDeck(t, f, side * 0.63, q)) return q;
    }
  }
}

export type FootBoarding = {
  slow: boolean;
  // Titik awal tetap di tanah sampai tangan benar-benar menangkap palang.
  start: { x: number; z: number };
  yaw: number;
  run: number;
  low: number;
};

export function trainAccess(l: Locomotion, reach: number): Traversal | null | undefined {
  const { terrain, x, z } = l, startY = l.groundS.value;
  let best: Traversal | undefined;
  let score = Infinity;
  for (const f of terrain.moving) {
    if (!(f instanceof CarFrame) || Math.hypot(x - f.x, z - f.z) > 10.4) continue;
    const { u, v } = f.local(x, z);
    const side = Math.sign(u), end = Math.sign(v);
    const dv = Math.cos(l.heading - f.yaw);
    if (Math.abs(startY - DECK) < 0.14 && f.passenger && Math.abs(u) <= 1.4) {
      const adjacent = CARS[CARS.indexOf(f.car) - end];
      if (adjacent && adjacent.kind !== 'flat') continue;
      const edge = Math.abs(v) - 6.76;
      if (edge < -1.1 || edge > 1.85 || dv * end * (edge < 0 ? 1 : -1) < 0.24) continue;
      return { kind: 'roof', frame: f, x, z, heading: f.yaw + (end > 0 ? Math.PI : 0),
        startY, edge, land: edge + 1.04, top: 4.455, finishY: 4.455, center: u * end, duration: 2.92 };
    }
    if (startY >= DECK - 0.14 || startY < -1 || (!f.passenger && f.car.kind !== 'flat')) continue;
    const slow = f.speed < FAST;
    const along = l.vx * Math.sin(f.yaw) + l.vz * Math.cos(f.yaw);
    const run = Math.hypot(l.vx, l.vz);
    const lookAhead = slow ? 0.26 : 0.39;
    const intercept = v + (along - f.speed) * lookAhead;
    const offer = (kind: Traversal['kind'], gu: number, gv: number, heading: number,
      top: number, low: number, inside: number, cost: number) => {
      const anchor = carPoint(f, gu, gv);
      const dx = Math.sin(heading), dz = Math.cos(heading);
      const distance = (anchor.x - x) * dx + (anchor.z - z) * dz;
      const facing = Math.cos(l.heading - heading);
      const closing = l.vx * dx + l.vz * dz;
      // Space sendiri cukup. Saat membelakangi kereta, pertahankan lompat biasa.
      if (distance < 0.1 || distance > 2.28 + 0.43 * smoothstep(1, 5, run) ||
          (facing < -0.35 && closing < 0.25) || top - startY > reach + 0.08) return;
      const rank = cost + distance + 0.33 * (1 - facing);
      if (rank >= score) return;
      const tx = anchor.x + dx * inside, tz = anchor.z + dz * inside;
      const target = f.local(tx, tz);
      if (!clearDeck(terrain, f, target.u, target.v)) return;
      const base = kind === 'rail' ? 2.45 : kind === 'grip' ? 1.98 : kind === 'balcony' ? 1.57 : 1.36;
      score = rank;
      best = { kind, frame: f, ...anchor, heading, startY, top, finishY: DECK,
        edge: 0, land: inside, duration: base + (slow ? 0.23 : 0) + 0.1 * Math.max(0, distance - 0.9),
        board: { slow, start: { x, z }, yaw: l.heading, run, low } };
    };

    if (f.tail && v < -6.79 && Math.abs(u) < 1.72) {
      const middle = Math.abs(u) < 0.59;
      if (middle && !slow) return null;
      if (middle) offer('mantle', clamp(u, -0.23, 0.23), -7.24, f.yaw, DECK, DECK, 1.2, 0);
      else offer('grip', side * clamp(Math.abs(u), 0.94, 1.2), -6.55, f.yaw, REAR_BAR, LOW_GRAB.height, 0.57, 0);
      continue;
    }
    if (Math.abs(u) < 1.53 || Math.abs(u) > 4.25) continue;
    const heading = f.yaw - side * Math.PI / 2;
    if (f.passenger) {
      // Tangga di kedua ujung setiap gerbong, termasuk balkon antar gerbong.
      const difference = Math.min(Math.abs(Math.abs(v) - 5.99), Math.abs(intercept - end * 5.99));
      if (difference < 1.46 && Math.abs(v) >= 4.53 && Math.abs(v) <= 7.55)
        offer('balcony', side * 1.48, end * 5.99, heading, 2.06, 1.58, 0.72, difference);
    } else if (Math.abs(v) <= 6.05) {
      const predicted = clamp(intercept, v - 3.6, v + 1.35);
      const slot = supplyLanding(terrain, f, side, predicted, 1.12)
        ?? supplyLanding(terrain, f, side, v, 1.12);
      if (slot !== undefined) {
        offer(side > 0 ? 'grip' : 'rail', side * 1.36, slot, heading,
          GUARD, LOW_GRAB.height, 0.73, Math.max(0, Math.abs(slot - predicted) - 0.55));
      }
    }
  }
  return best;
}
