/**
 * Kuda yang kaget dan kabur: berdiri tenang, mengangkat kaki depannya, lalu lari sekuat tenaga menyusuri jalur ini. Larinya dari mesin
 * kuda Playtest, dihitung sekali. Sebelum dan sesudahnya kudanya berdiri seperti biasa dan bisa berakting lewat `HorseActor`.
 */
import { HorseLocomotion, blendHorseSnapshots, type HorseSnapshot } from '../../sim/horseLocomotion';
import { clamp } from '../../sim/mathx';
import { Terrain } from '../../sim/terrain';
import type { AnyStage } from './stage';

export interface BoltOpts {
  /** Berdirinya, ruang set, hadapnya derajat. */
  x: number; z: number; yaw: number;
  /** Frame ia kaget, dan frame ia mulai lari (sesudah kaki depannya turun). */
  startle: number; go?: number;
  /** Titik-titik jalurnya sesudah itu. */
  way: Array<[number, number]>;
  /** Laju tertingginya, m/dtk. */
  top?: number;
  /** Akhir gerakannya. Sesudah itu kudanya tidak digambar lagi. */
  to: number;
}
type Frame = HorseSnapshot & { hoovesWorld: HorseSnapshot['hooves'] };
const FPS = 24, STEP = 5;
export class Bolt {
  readonly frames: Frame[] = [];
  /** Kaki depannya turun lagi, lalu lari. */
  readonly go: number;
  /** Tiap kuku menapak: frame, laju. */
  readonly beats: Array<{ t: number; speed: number; x: number; z: number }> = [];
  constructor(stage: AnyStage, readonly id: string, readonly o: BoltOpts) {
    const horse = new HorseLocomotion(new Terrain()), dt = 1 / (FPS * STEP), [ox, oy, oz] = stage.origin, yaw = (o.yaw * Math.PI) / 180, way: Array<[number, number]> = [[o.x, o.z], ...o.way];
    horse.autonomousRoam = false; horse.setIdlePersona(0.34); horse.reset(o.x, o.z, yaw, 0);
    for (let i = 0; i < 2 * FPS * STEP; i++) { horse.stopCommand(); horse.step(dt); }
    let leg = 1, free = -1;
    const last: number[] = [0, 0, 0, 0];
    for (let n = 0; n <= (o.to - o.startle) * STEP; n++) {
      const t = o.startle + n / STEP;
      if (!n) horse.triggerSpaceAction();
      if (free < 0 && n > 5 && (o.go === undefined ? !horse.isRearing : t >= o.go && !horse.isRearing)) free = t;
      if (free >= 0) {
        // Titik tujuannya selalu tiga meter di depan, di sepanjang jalurnya.
        while (leg < way.length - 1 && Math.hypot(way[leg][0] - horse.x, way[leg][1] - horse.z) < 2.6) leg++;
        const dx = way[leg][0] - horse.x, dz = way[leg][1] - horse.z, d = Math.hypot(dx, dz) || 1, v = (o.top ?? 11) * clamp(0.45 + (t - free) / 22, 0, 1);
        horse.setVelocityCommand((dx / d) * v, (dz / d) * v);
      } else horse.stopCommand();
      horse.step(dt);
      if (n % STEP) continue;
      const s = structuredClone(horse.curSnap) as Frame;
      s.hooves.forEach((h, i) => { if (last[i] > 0.03 && h.y <= 0.03 && free >= 0) this.beats.push({ t, speed: horse.speed, x: h.x, z: h.z }); last[i] = h.y; });
      s.x += ox; s.z += oz; s.groundY += oy; s.barrelY += oy;
      for (const h of s.hooves) { h.x += ox; h.y += oy; h.z += oz; }
      s.hoovesWorld = s.hooves; this.frames.push(s);
    }
    this.go = free < 0 ? o.to : free;
    const out: Frame = structuredClone(this.frames[0]);
    stage.add(() => (t, on) => {
      const model = on.horses?.get(id)?.model;
      if (!model) return;
      model.group.visible = t < o.to;
      if (t < o.startle || t >= o.to) return;
      const f = clamp(t - o.startle, 0, this.frames.length - 1), i = Math.floor(f), j = Math.min(i + 1, this.frames.length - 1);
      blendHorseSnapshots(this.frames[i], this.frames[j], f - i, out); out.hoovesWorld = out.hooves;
      model.applyLocomotionWorldIK(out);
    });
  }
  /** Letak badannya di ruang set, untuk kamera dan orang yang menghindar. */
  at(t: number, origin: readonly number[]) { const s = this.frames[Math.round(clamp(t - this.o.startle, 0, this.frames.length - 1))]; return { x: s.x - origin[0], z: s.z - origin[2], yaw: (s.heading * 180) / Math.PI }; }
}
