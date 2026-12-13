import { railPoint, serviceAt } from './railway';
import type { MovingFrame, Solid, Terrain } from './terrain';
import type { ActionMachine } from './actionMachine';
import { wrapAngle } from './mathx';

export const DECK = 1.56;
export const CARS = [
  { kind: 'engine', offset: 43.5, length: 13 },
  { kind: 'tender', offset: 32.65, length: 8 },
  { kind: 'coach', offset: 21, length: 13.6 },
  { kind: 'dining', offset: 7, length: 13.6 },
  { kind: 'sleeper', offset: -7, length: 13.6 },
  { kind: 'parlor', offset: -21, length: 13.6 },
  { kind: 'flat', offset: -34.2, length: 12 },
] as const;
export type Car = typeof CARS[number];
export const CARGO = [
  [-1, -3.6, 0.86, 1.84, 1.12], [1, -1.65, 0.87, 1.42, 1.28],
  [-1, 1.64, 0.85, 1.51, 0.91], [1, 3.91, 0.85, 1.86, 1.04],
];
export const BAYS = [-4.2, -2.1, 0, 2.1, 4.2];
type Part = Solid & { u: number; v: number };

export class CarFrame implements MovingFrame {
  x = 0;
  z = 0;
  yaw = 0;
  parts: Part[] = [];
  constructor(readonly car: Car) {
    const block = (u: number, v: number, w: number, d: number, y0: number, h: number, climb?: Solid['climb']) => {
      this.parts.push({ u, v, cx: 0, cz: 0, hu: w / 2, hv: d / 2, yaw: 0, y0, y1: h, h,
        rad: Math.hypot(w, d) / 2, frame: this, climb });
    };
    const { kind, length } = car;
    if (kind === 'tender') {
      block(0, 0, 3.03, length, 0, 3.86);
      return;
    }
    // Pijakan ujung tumpang tindih di sambungan fleksibel.
    block(0, 0, 3.04, length, 0, DECK, 'deck');
    if (kind === 'engine') {
      block(0, 1.83, 3, 9.32, 0, 4.37);
      for (const side of [-1, 1]) block(side * 1.47, -4.1, 0.12, 2.5, DECK, 4.34);
      return;
    }
    for (const side of [-1, 1]) block(0, side * length / 2, 1.32, 1.1, 0.99, DECK, 'deck');
    if (kind === 'flat') {
      for (const [x, z, w, d, h] of CARGO) block(x, z, w, d, DECK, DECK + h, 'box');
      return;
    }
    for (const side of [-1, 1]) {
      block(side * 1.46, 0, 0.14, 10.8, DECK, 4.28);
      for (const end of [-1, 1]) block(side * 1.04, end * 5.36, 0.91, 0.12, DECK, 4.28);
      if (kind === 'sleeper') block(side * 0.98, 0, 0.88, 9.81, DECK, 3.51);
      else if (kind === 'dining') {
        for (const z of [-3.27, 0, 3.27]) block(side * 0.97, z, 0.9, 2.62, DECK, 2.62);
      } else for (const z of BAYS) block(side * 0.97, z, 0.86, 0.96, DECK, 2.69);
    }
  }

  /** Posisi badan dari dua titik bogie, bukan arah satu titik tengah. */
  place(distance: number) {
    const d = this.car.length * 0.33;
    const a = railPoint(distance + this.car.offset - d), b = railPoint(distance + this.car.offset + d);
    this.x = (a.x + b.x) / 2;
    this.z = (a.z + b.z) / 2;
    this.yaw = Math.atan2(b.x - a.x, b.z - a.z);
    const c = Math.cos(this.yaw), sn = Math.sin(this.yaw);
    for (const part of this.parts) {
      part.cx = this.x + c * part.u + sn * part.v;
      part.cz = this.z - sn * part.u + c * part.v;
      part.yaw = this.yaw;
    }
  }

  contains(x: number, z: number) {
    const c = Math.cos(this.yaw), sn = Math.sin(this.yaw), u = x - this.x, v = z - this.z;
    return Math.abs(c * u - sn * v) < 1.6 && Math.abs(sn * u + c * v) < this.car.length / 2 + 0.28;
  }
}

export class Train {
  readonly frames = CARS.map(car => new CarFrame(car));
  service = serviceAt(0);
  private positioned = false;
  constructor(terrain: Terrain) {
    terrain.moving = this.frames;
    this.update(0);
  }

  /** Cari tepi peron yang bebas di depan pintu terbuka saat kereta berhenti. */
  boardingSpot(terrain: Terrain) {
    if (!this.service.stop) return;
    for (const i of [3, 4, 2, 5, 6]) {
      const frame = this.frames[i];
      const c = Math.cos(frame.yaw), sn = Math.sin(frame.yaw);
      for (const side of [-1, 1]) for (const door of [-1, 1]) {
        const v = i === 6 ? 0 : door * 6;
        const x = frame.x + v * sn + 2.17 * side * c;
        const z = frame.z + v * c - 2.17 * side * sn;
        const y = terrain.heightAt(x, z, 0);
        if (y < 0.28 || y > 0.6 || terrain.collideCircle(x, z, 0.49, undefined, y).hit) continue;
        return { x, z, y, heading: (frame.yaw - side * Math.PI / 2) * 180 / Math.PI };
      }
    }
  }

  cabin(x: number, y: number, z: number) {
    return y >= DECK - 0.15 && y < 4.16 && this.frames.some(f => f.car.kind !== 'flat' &&
      f.car.kind !== 'tender' && f.contains(x, z));
  }

  update(t: number, actor?: ActionMachine) {
    const next = serviceAt(t);
    const l = actor?.loco;
    if (this.service.s === next.s && this.positioned) {
      this.service = next;
      return;
    }
    this.positioned = true;
    const aboard = actor?.traversal?.frame ?? (l && l.groundS.value > DECK - 0.13 &&
      actor?.state !== 'ragdoll' && this.frames.find(f => f.contains(l.x, l.z)));
    for (const frame of this.frames) {
      const { x, z, yaw } = frame;
      frame.place(next.s);
      if (frame === aboard && actor && l && Math.abs(next.s - this.service.s) < 1) {
        const turn = wrapAngle(frame.yaw - yaw);
        const c = Math.cos(turn), sn = Math.sin(turn);
        const carry = (p: { x: number; z: number }) => {
          const u = p.x - x, v = p.z - z;
          p.x = frame.x + c * u + sn * v;
          p.z = frame.z - sn * u + c * v;
        };
        l.carry(carry, turn);
        if (actor.traversal) {
          carry(actor.traversal);
          actor.traversal.heading += turn;
        }
        if (actor.state === 'airborne') {
          const p = { x: actor.airX, z: actor.airZ };
          carry(p);
          actor.airX = p.x;
          actor.airZ = p.z;
          actor.airHeading += turn;
        }
      }
    }
    this.service = next;
  }
}
