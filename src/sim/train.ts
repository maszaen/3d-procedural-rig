import { railPoint, serviceAt } from './railway';
import type { MovingFrame, Solid, Terrain } from './terrain';
import type { HorseLocomotion } from './horseLocomotion';
import type { ActionMachine } from './actionMachine';
import { wrapAngle } from './mathx';

export const DECK = 1.56;
export const CARS = [
  { kind: 'engine', offset: 43.5, length: 13 },
  { kind: 'tender', offset: 32.65, length: 8 },
  { kind: 'coach', offset: 21, length: 13.6 },
  { kind: 'dining', offset: 7, length: 13.6 },
  { kind: 'flat', offset: -6.2, length: 12, supply: 0 },
  { kind: 'sleeper', offset: -19.4, length: 13.6 },
  { kind: 'coach', offset: -33.4, length: 13.6 },
  { kind: 'flat', offset: -46.6, length: 12, supply: 1 },
  { kind: 'sleeper', offset: -59.8, length: 13.6 },
  { kind: 'parlor', offset: -73.8, length: 13.6 },
] as const;
export type Car = typeof CARS[number];
export const LOW_GRAB = { height: DECK + 0.046, outset: 0.234 };
export const GUARD = DECK + 0.74;
export const REAR_BAR = DECK + 0.93;
export const FAST = 3.2;
// +u adalah kiri bila menghadap lokomotif. Sisakan lorong dan celah untuk naik.
export const CARGO = [
  [['canvas', 0.88, -4.24, 0.86, 1.8, 0.8], ['trunk', 0.92, -2.37, 0.76, 1.29, 0.58],
   ['crate', 0.92, 1.81, 0.75, 0.87, 0.76], ['barrel', 0.87, 2.92, 0.76, 0.76, 0.89],
   ['sacks', 0.88, 4.33, 0.85, 1.46, 0.68]],
  [['barrel', 0.9, -4.82, 0.74, 0.74, 0.86], ['barrel', 0.9, -3.89, 0.74, 0.74, 0.86],
   ['sacks', 0.89, -2.36, 0.86, 1.46, 0.72], ['canvas', 0.88, 2.37, 0.84, 1.88, 0.98],
   ['trunk', 0.89, 4.36, 0.82, 1.51, 0.64]],
] as const;

export function carPose(car: Car, distance: number) {
  const d = car.length * 0.33;
  const a = railPoint(distance + car.offset - d), b = railPoint(distance + car.offset + d);
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}
export const BAYS = [-4.2, -2.1, 0, 2.1, 4.2];
type Part = Solid & { u: number; v: number };

/** Gerbong datar pertama bisa diganti gerbong barang berharga untuk film (Before the Rope).
 *  Playtest tetap memakai gerbong datar. Ukuran lokal: +u = kiri bila menghadap lokomotif. */
export const EXPRESS_CAR = 4;
export const EXPRESS = {
  wall: 1.46, // muka luar dinding samping
  inner: 1.36, // muka dalam dinding samping
  ends: 5.82, // muka luar dinding ujung
  eave: 4.02,
  door: { half: 0.86, top: DECK + 2.0 }, // bukaan pintu geser, berpusat di v = 0
  table: { u: -1.03, v: 0.55, w: 0.66, d: 1.9, top: DECK + 0.84 },
  safe: { u: -1.0, v: -1.38, w: 0.74, d: 0.86, h: 1.08 },
  cases: { u: -1.12, v: -3.9, w: 0.5, d: 3.2, h: 2.05 },
  trunks: [[0.95, -3.35, 0.78, 2.6, 1.05], [0.98, 3.2, 0.72, 2.9, 0.92]] as const,
  rack: { u: -1.16, v: 3.6, w: 0.42, d: 3.6, h: 1.55 },
};

export class CarFrame implements MovingFrame {
  x = 0;
  z = 0;
  yaw = 0;
  parts: Part[] = [];
  speed = 0;
  /** Hanya untuk gerbong EXPRESS_CAR. */
  express = false;
  /** Bukaan pintu geser gerbong barang berharga: 0 tertutup, 1 terbuka penuh. */
  door = 0;
  get tail() { return this.car === CARS[CARS.length - 1]; }
  get passenger() { return this.car.kind !== 'flat' && this.car.kind !== 'engine' && this.car.kind !== 'tender'; }
  local(x: number, z: number) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return { u: (x - this.x) * c - (z - this.z) * s, v: (x - this.x) * s + (z - this.z) * c };
  }
  roof(x: number, z: number) {
    if (!this.passenger) return -Infinity;
    const { u, v } = this.local(x, z);
    if (Math.abs(v) > 6.76 || Math.abs(u) > 1.62) return -Infinity;
    return Math.abs(v) <= 5.5 && Math.abs(u) <= 0.76
      ? 4.59 + 0.14 * (1 - (u / 0.76) ** 2)
      : 4.13 + 0.325 * (1 - (u / 1.62) ** 2);
  }
  constructor(readonly car: Car) {
    this.build();
  }

  setExpress(on: boolean) {
    if (this.express === on || this.car !== CARS[EXPRESS_CAR]) return;
    this.express = on;
    this.door = 0;
    this.build();
  }

  private build() {
    this.parts = [];
    const block = (u: number, v: number, w: number, d: number, y0: number, h: number, climb?: Solid['climb']) => {
      this.parts.push({ u, v, cx: 0, cz: 0, hu: w / 2, hv: d / 2, yaw: 0, y0, y1: h, h,
        rad: Math.hypot(w, d) / 2, frame: this, climb });
    };
    const { car } = this;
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
    if (this.express) {
      const E = EXPRESS, top = E.eave, t = E.wall - E.inner;
      const segment = (E.ends - E.door.half) / 2;
      // Dinding kiri berpintu (u > 0), dinding kanan utuh, dua dinding ujung.
      for (const s of [-1, 1]) block((E.wall - t / 2), s * (E.door.half + segment), t, segment * 2, DECK, top);
      block(-(E.wall - t / 2), 0, t, E.ends * 2, DECK, top);
      for (const s of [-1, 1]) block(0, s * (E.ends - 0.06), E.wall * 2, 0.12, DECK, top);
      const { table, safe, cases, rack } = E;
      block(table.u, table.v, table.w, table.d, DECK, table.top, 'box');
      block(safe.u, safe.v, safe.w, safe.d, DECK, DECK + safe.h, 'box');
      block(cases.u, cases.v, cases.w, cases.d, DECK, DECK + cases.h);
      block(rack.u, rack.v, rack.w, rack.d, DECK, DECK + rack.h);
      for (const [u, v, w, d, h] of E.trunks) block(u, v, w, d, DECK, DECK + h, 'box');
      return;
    }
    if (kind === 'flat') {
      for (const side of [-1, 1]) block(side * 1.36, 0, 0.075, 11.84, DECK, GUARD, 'fence');
      for (const [, x, z, w, d, h] of CARGO[car.supply]) block(x, z, w, d, DECK, DECK + h, 'box');
      return;
    }
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) block(side * 1.07, end * 6.55, 0.79, 0.08, DECK, REAR_BAR, 'fence');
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
    const pose = carPose(this.car, distance);
    this.x = pose.x;
    this.z = pose.z;
    this.yaw = pose.yaw;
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

export type TrainService = { s: number; speed: number; stop: string | null; remaining: number };

/**
 * Override posisi kereta dari film (keyframe di Animate). Berlaku untuk SEMUA kereta yang dirender
 * (kereta jadwal maupun kereta khusus film set) dan menang atas jadwal, kendali manual, dan kurva film set.
 * `shown` = posisi kereta yang terakhir tampil (untuk nilai dasar slider sebelum ada key).
 */
export const trainFilm: {
  /** null dari fungsi = frame ini tidak dikunci key (kereta ikut jadwal / kurva film set aslinya). */
  keyed: ((t: number) => { s: number; speed: number } | null) | null;
  shown: { s: number; speed: number } | null;
  /** Kereta yang terakhir tampil: kereta dunia (jadwal/fisika) atau kereta khusus film set (visual saja). */
  shownBy: 'world' | 'set' | null;
} = { keyed: null, shown: null, shownBy: null };

/** Batas kendali manual lokomotif (m/s, m/s²). */
export const DRIVE = { maxForward: 16, maxReverse: 4, accel: 0.62, brake: 1.5, emergency: 3.2, roll: 0.035 };

export class Train {
  readonly frames = CARS.map(car => new CarFrame(car));
  service: TrainService = serviceAt(0);
  private positioned = false;
  /** Sumber gerak: jadwal stasiun, atau kendali manual masinis (Playtest). */
  drive: 'schedule' | 'manual' = 'schedule';
  /** Posisi (m sepanjang rute) & kecepatan (m/s, negatif = mundur) saat dikemudikan manual. */
  manual = { s: 0, v: 0, throttle: 0, brake: 0 };
  constructor(terrain: Terrain) {
    terrain.moving = this.frames;
    this.update(0);
  }

  serviceFor(t: number): TrainService {
    const k = trainFilm.keyed?.(t);
    if (k) return { s: k.s, speed: k.speed, stop: null, remaining: 0 };
    if (this.drive === 'manual') return { s: this.manual.s, speed: this.manual.v, stop: null, remaining: 0 };
    return serviceAt(t);
  }

  /**
   * Tempomat (m/s) saat dikemudikan: kecepatan ditahan PERSIS (tanpa hambatan gulir), W/S menaikkan / menurunkan
   * target dengan laju gas / rem. null = mati (momentum biasa). Untuk film yang butuh kecepatan konstan.
   */
  cruise: number | null = null;

  stepCruise(dt: number, up: boolean, down: boolean) {
    const m = this.manual;
    let c = this.cruise ?? m.v;
    if (up && !down) c += DRIVE.accel * (c >= 0 ? Math.max(0.15, 1 - c / DRIVE.maxForward) : 1) * dt;
    else if (down && !up) c -= (c > 0 ? DRIVE.brake : DRIVE.accel * 0.5) * dt;
    c = Math.max(-DRIVE.maxReverse, Math.min(DRIVE.maxForward, c));
    this.cruise = c;
    m.throttle = up ? 1 : 0;
    m.brake = down ? 1 : 0;
    m.v = c;
    m.s += m.v * dt;
  }

  /** Ambil alih dari jadwal tanpa lompatan: mulai dari posisi & kecepatan saat ini. */
  takeControl() {
    if (this.drive === 'manual') return;
    this.manual = { s: this.service.s, v: this.service.speed, throttle: 0, brake: 0 };
    this.drive = 'manual';
  }

  /** Kembalikan kereta ke jadwal (posisi melompat ke jadwal waktu sekarang). */
  releaseToSchedule() {
    this.drive = 'schedule';
    this.manual.throttle = this.manual.brake = 0;
  }

  /**
   * Integrasi kendali manual. `throttle` −1..1 (negatif = mundur), `brake` 0..1.
   * Rem & hambatan gulir selalu menarik kecepatan ke 0, tidak pernah membalik arah.
   */
  stepManual(dt: number, throttle: number, brake: number) {
    const m = this.manual;
    m.throttle += (throttle - m.throttle) * Math.min(1, dt * 2.2);
    m.brake += (brake - m.brake) * Math.min(1, dt * 4);
    // gas: maju melemah mendekati batas kecepatan; gas berlawanan arah gerak tidak bekerja (harus rem dulu)
    const g = m.throttle;
    if (g > 0 && m.v >= -0.05) m.v += g * DRIVE.accel * Math.max(0, 1 - m.v / DRIVE.maxForward) * dt;
    else if (g < 0 && m.v <= 0.05) m.v += g * DRIVE.accel * 0.5 * Math.max(0, 1 + m.v / DRIVE.maxReverse) * dt;
    const stop = (m.brake * DRIVE.brake + DRIVE.roll) * dt;
    m.v = Math.abs(m.v) <= stop ? (Math.abs(g) > 0.02 && Math.sign(g) === Math.sign(m.v || g) ? m.v : 0) : m.v - Math.sign(m.v) * stop;
    m.v = Math.max(-DRIVE.maxReverse, Math.min(DRIVE.maxForward, m.v));
    m.s += m.v * dt;
  }

  get expressFrame() { return this.frames[EXPRESS_CAR]; }

  /** Pasang atau lepas gerbong barang berharga (blok tabrakan ikut diganti). */
  setExpress(on: boolean) {
    const frame = this.expressFrame;
    if (frame.express === on) return;
    frame.setExpress(on);
    frame.place(this.service.s);
  }

  /** Cari tepi peron yang bebas di depan pintu terbuka saat kereta berhenti. */
  boardingSpot(terrain: Terrain) {
    if (!this.service.stop) return;
    for (const i of [3, 2, 5, 6, 8, 9]) {
      const frame = this.frames[i];
      const c = Math.cos(frame.yaw), sn = Math.sin(frame.yaw);
      for (const side of [-1, 1]) for (const door of [-1, 1]) {
        const v = door * 5.98;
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

  // Kontak lokal mengikuti arah tiap gerbong di tikungan. Gesekan samping
  // memberi momentum sepanjang rel, pilot depan membelokkan ke tepi terdekat.
  private contact(x: number, z: number, radius: number) {
    const speed = this.service.speed;
    for (const f of this.frames) {
      if (Math.abs(f.x - x) > 9 || Math.abs(f.z - z) > 9) continue;
      const { u, v } = f.local(x, z);
      const du = Math.max(0, Math.abs(u) - 1.52);
      const dv = Math.max(0, Math.abs(v) - f.car.length / 2);
      if (du * du + dv * dv > (radius + 0.015) ** 2) continue;
      const front = f.car.kind === 'engine' && v > 6.25;
      const side = u < 0 ? -1 : 1;
      const along = speed * (front ? 0.83 : 0.56);
      const outward = side * (front ? (2.55 + 0.16 * speed) * Math.max(0.35, 1 - Math.abs(u) * 0.39) : speed * 0.1);
      const sn = Math.sin(f.yaw), c = Math.cos(f.yaw);
      return { vx: sn * along + c * outward, vz: c * along - sn * outward, vy: speed * (front ? 0.15 : 0.06) };
    }
  }

  /**
   * Kereta fisika tidak sedang berada di posisi kereta yang tampil (mis. rekam di scene dengan kereta khusus film
   * set yang belum di-key: kereta fisika ikut jadwal, tak terlihat) → jangan menabrak siapa pun.
   */
  ghost = false;

  private impacts(actor?: ActionMachine, horse?: HorseLocomotion) {
    if (this.ghost || Math.abs(this.service.speed) < FAST) return;
    if (actor && !actor.traversal && actor.state !== 'ragdoll' && actor.state !== 'revive') {
      const l = actor.loco;
      const feet = actor.state === 'airborne' ? actor.airY : l.groundS.value;
      if (feet > -1.65 && feet < DECK - 0.13) {
        const hit = this.contact(l.x, l.z, 0.37 * l.bodyRScale);
        if (hit) actor.applyImpact({ ...hit, forceRagdoll: true });
      }
    }
    if (horse && !horse.isRagdolling && horse.groundY > -2 && horse.groundY < DECK - 0.13) {
      for (const offset of [0, 0.36, -0.36]) {
        const hit = this.contact(horse.x + Math.sin(horse.heading) * offset, horse.z + Math.cos(horse.heading) * offset, 0.39);
        if (hit) {
          horse.triggerRagdoll(0, 0, hit);
          break;
        }
      }
    }
  }

  /** Meluncur sendiri dengan `manual.v` tanpa masinis (kereta fisika mengikuti kereta film set saat rekam di scene). */
  coast = false;
  private coastT = -1;

  update(t: number, actor?: ActionMachine, horse?: HorseLocomotion) {
    if (this.coast && this.drive === 'manual') {
      if (this.coastT >= 0 && t > this.coastT) this.manual.s += this.manual.v * (t - this.coastT);
      if (t > this.coastT) this.coastT = t;
    } else this.coastT = -1;
    const next = this.serviceFor(t);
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
      frame.speed = next.speed;
      if (frame === aboard && actor && l && Math.abs(next.s - this.service.s) < 1) {
        const turn = wrapAngle(frame.yaw - yaw);
        const c = Math.cos(turn), sn = Math.sin(turn);
        const carry = (p: { x: number; z: number }) => {
          const u = p.x - x, v = p.z - z;
          p.x = frame.x + c * u + sn * v;
          p.z = frame.z - sn * u + c * v;
        };
        l.carry(carry, turn);
        actor.carryBlend(carry, turn);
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
    this.impacts(actor, horse);
  }
}
