/**
 * Kuda yang kaget dan kabur: berdiri tenang, mengangkat kaki depannya, lalu lari sekuat tenaga menyusuri jalur ini. Larinya dari mesin
 * kuda Playtest, dihitung sekali. Sebelum dan sesudahnya kudanya berdiri seperti biasa dan bisa berakting lewat `HorseActor`.
 */
import * as THREE from 'three';
import { RopeMesh } from '../../assets/rope';
import { HorseLocomotion, blendHorseSnapshots, type HorseSnapshot } from '../../sim/horseLocomotion';
import { clamp, smoothstep } from '../../sim/mathx';
import { Terrain } from '../../sim/terrain';
import type { AnyStage } from './stage';

/** Tali tuntunnya: dari cincin kekangnya ke kepalan orang yang memegangnya, menegang waktu kepalanya terangkat, terenggut, lalu terseret di sisinya. */
export interface LeadOpts {
  /** Kepalan yang memegangnya, dunia. */
  hand: (t: number) => THREE.Vector3;
  /** Frame ujungnya terenggut dari kepalan itu. */
  free: number;
  /** Panjang seluruhnya, dan yang terulur dari mulutnya ke kepalan selagi kudanya tenang, meter. Sisanya menjuntai di bawah kepalan. */
  long?: number; out?: number;
  /** Sisi mulutnya: 1 = kiri. */
  side?: 1 | -1;
  r?: number; color?: number;
}
export interface BoltOpts {
  lead?: LeadOpts;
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
    if (o.lead) this.rope(stage, o.lead);
  }
  /** Tali tuntunnya. Letaknya selalu dihitung dari mulut kudanya di frame itu, jadi ikut ke mana pun kepalanya bergerak. */
  private rope(stage: AnyStage, o: LeadOpts) {
    const long = o.long ?? 1.5, slack = o.out ?? 0.62, V = THREE.Vector3, down = new V(0, -1, 0);
    stage.add((set) => {
      const mesh = new RopeMesh({ r: o.r ?? 0.0105, length: long, color: o.color }), ring = new V(); set.add(mesh.group);
      return (t, on) => {
        const model = on.horses?.get(this.id)?.model;
        mesh.group.visible = !!model && t < this.o.to;
        if (!model || t >= this.o.to) return;
        model.bitRing(o.side ?? 1, ring);
        const line: THREE.Vector3[] = [], floor = stage.origin[1] + 0.02;
        if (t < o.free) {
          const hand = o.hand(t), far = ring.distanceTo(hand), run = Math.max(slack, far), sag = Math.sqrt(Math.max(0, (3 * far * (run - far)) / 8)), rest = Math.max(0.05, long - run);
          for (let i = 0; i <= 8; i++) { const u = i / 8, q = ring.clone().lerp(hand, u); q.y -= 4 * sag * u * (1 - u); line.push(q); }
          const back = hand.clone().sub(ring).setY(0).normalize();
          for (const u of [0.18, 0.55, 1]) { const q = hand.clone().addScaledVector(down, rest * u).addScaledVector(back, 0.05 * Math.sin(Math.PI * Math.min(1, u * 1.2))); q.y = Math.max(q.y, floor); line.push(q); }
        } else {
          // Terenggut: ujungnya melecut dari kepalannya, lalu menjuntai dan terseret ke belakang selama kudanya lari.
          const k = (t - o.free) / FPS, a = this.at(t - 1, stage.origin), b = this.at(t + 1, stage.origin), v = new V(b.x - a.x, 0, b.z - a.z).multiplyScalar(FPS / 2), across = new V(-v.z, 0, v.x).multiplyScalar(0.02);
          const thrown = o.hand(o.free).sub(ring).normalize(), whip = Math.exp(-k / 0.17), hang = down.clone().addScaledVector(v, -0.045), trail = down.clone().addScaledVector(v, -0.13).addScaledVector(across, Math.sin(t * 0.55)).add(new V(0, 0.22 * Math.sin(t * 0.83) * smoothstep(0, 4, v.length()), 0));
          hang.lerp(thrown, whip * 0.7).normalize(); trail.lerp(thrown.clone().setY(thrown.y + 0.5), whip).normalize();
          for (let i = 0; i <= 10; i++) { const u = i / 10, q = ring.clone().addScaledVector(hang.clone().lerp(trail, u).normalize(), long * u * 0.97); q.y = Math.max(q.y, floor); line.push(q); }
        }
        mesh.shape(line);
      };
    });
  }
  /** Letak badannya di ruang set, untuk kamera dan orang yang menghindar. */
  at(t: number, origin: readonly number[]) { const s = this.frames[Math.round(clamp(t - this.o.startle, 0, this.frames.length - 1))]; return { x: s.x - origin[0], z: s.z - origin[2], yaw: (s.heading * 180) / Math.PI }; }
}
