import type { ActionMachine } from './actionMachine';
import { ContactPose } from './boardingPose';
import { IDLE_HIP_H } from './dims';
import type { HorseLocomotion } from './horseLocomotion';
import type { HorseMountController } from './horseRider';
import { clamp, lerp, smoothstep, wrapAngle } from './mathx';
import { CarFrame, DECK, GUARD } from './train';
import { carPoint, supplyLanding } from './trainBoarding';
import type { Traversal } from './traversal';
import { blendWorldPoses, copyWorldPose, createWorldPose, rebuildDerivedJoints, type WorldPose } from './worldPose';

const HOLD = 2, PREP = 0.83, FLIGHT = 0.79, RECOVER = 0.41;
type Target = { frame: CarFrame; side: number; slot: number };
export type Launch = { x: number; y: number; z: number; vx: number; vz: number };
export type TransferPrompt = { progress: number; supply: string; launching: boolean };

export function transferTarget(h: HorseLocomotion, locked?: CarFrame): Target | undefined {
  if (h.getRiderActionInfo().specialState !== 'none' || h.groundY < -0.38 || h.groundY > 0.82) return;
  for (const f of h.terrain.moving) {
    if (!(f instanceof CarFrame) || f.car.kind !== 'flat' || f.express || (locked && f !== locked)) continue;
    const { u, v } = f.local(h.x, h.z);
    if (Math.abs(u) < 1.99 || Math.abs(u) > 4.38 || Math.abs(v) > 5.95) continue;
    const along = h.vx * Math.sin(f.yaw) + h.vz * Math.cos(f.yaw);
    if (Math.cos(h.heading - f.yaw) < 0.65 || Math.abs(along - f.speed) > 3.55) continue;
    const side = Math.sign(u);
    // Kecepatan sejajar diwariskan dari kuda. Jangan arahkan kaki ke atas muatan.
    const projected = v + (along - f.speed) * FLIGHT;
    // Selama menahan Space kuda bisa menyesuaikan langkah menuju ruang kosong.
    const slot = supplyLanding(h.terrain, f, side, projected, 1.62)
      ?? supplyLanding(h.terrain, f, side, side > 0 ? 0 : clamp(v, -4.68, 4.68), 0.32);
    if (slot !== undefined && Math.abs(v - slot) < 5.45)
      return { frame: f, side, slot };
  }
}

// Pertahankan kedua kaki pada pelana yang ikut naik-turun sampai tolakan.
// Selama ancang-ancang, controller kuda tetap menjalankan gait dan pose duduk.
function gather(out: WorldPose, mount: HorseMountController, h: HorseLocomotion, heading: number, t: number) {
  const ease = (a: number, b: number) => smoothstep(a, b, t);
  const pulse = (a: number, b: number) => Math.sin(Math.PI * ease(a, b));
  const stand = ease(0, 0.58), load = pulse(0.469, 1), swing = ease(0.716, 0.985);
  const turn = ease(0.08, 0.77);
  const seat = mount.saddleSeat;
  const b = new ContactPose(out, seat.x, seat.z, h.heading + wrapAngle(heading - h.heading) * turn);
  const thrust = ease(0.756, 1);
  const hipY = seat.y + 0.18 + 0.585 * stand - 0.326 * load + 0.114 * thrust;
  const lean = 0.114 + 0.682 * load + 0.192 * pulse(0, 0.56) + 0.14 * thrust;
  b.root(0, hipY, -0.105 * load + 0.16 * thrust, lean, 0, 0.22 * wrapAngle(heading - h.heading) * pulse(0, 0.69));
  out.groundY = h.groundY;
  for (let i = 0; i < 2; i++) {
    const sign = i ? -1 : 1;
    const step = ease(i ? 0.082 : 0.215, i ? 0.386 : 0.528);
    const spread = lerp(0.362, 0.098, step);
    b.leg(i, sign * spread, seat.y - 0.592 * (1 - step) + 0.069 * Math.sin(Math.PI * step),
      sign * 0.064, 1.36 * (1 - step));
    b.arm(i, sign * (0.235 + 0.094 * load), hipY - 0.156 + 0.204 * load + 0.759 * swing,
      0.337 - 0.776 * load + 0.113 * swing);
  }
  rebuildDerivedJoints(out);
}

// Titik lepas tetap di dunia, sementara sasaran ikut bergerak bersama gerbong.
export function saddleFlight(p: Traversal, t: number, out: WorldPose) {
  const start = p.launch!;
  const sec = t * p.duration, f = Math.min(sec / FLIGHT, 1);
  const recovery = smoothstep(FLIGHT, p.duration, sec);
  const fall = Math.sin(Math.PI * Math.sqrt(recovery));
  // Transfer kecepatan longitudinal di udara. Komponen melintang berasal dari
  // tolakan kaki dan melambat sesaat sebelum telapak menapak di dek.
  const vx = Math.sin(p.heading), vz = Math.cos(p.heading);
  const driftX = start.x + start.vx * f * FLIGHT;
  const driftZ = start.z + start.vz * f * FLIGHT;
  const s = ((driftX - p.x) * vz - (driftZ - p.z) * vx) * (1 - smoothstep(0, 1, f));
  const d = ((driftX - p.x) * vx + (driftZ - p.z) * vz) * (1 - f) * (1 - 0.76 * f * f);
  const y = lerp(start.y, DECK + 0.857, f) + 0.5 * 9.81 * FLIGHT ** 2 * f * (1 - f)
    - 0.287 * fall + (IDLE_HIP_H - 0.857) * recovery;
  const b = new ContactPose(out, p.x + vz * s, p.z - vx * s, p.heading);
  const arc = Math.sin(Math.PI * f);
  b.root(0, y, d, 0.254 * (1 - recovery) + 0.242 * arc + 0.496 * fall, 0.088 * arc);
  out.groundY = lerp(p.startY, DECK, f);
  for (let i = 0; i < 2; i++) {
    const sign = i ? -1 : 1;
    const fold = Math.sin(Math.PI * smoothstep(i ? 0 : 0.069, i ? 0.95 : 1, f));
    const step = (1 - recovery) * sign * (0.066 - 0.22 * f);
    b.leg(i, sign * (0.098 + 0.115 * fold), lerp(p.startY, DECK, f)
      + 0.5 * 9.81 * FLIGHT ** 2 * f * (1 - f) + 0.427 * fold,
      d + step - 0.16 * (1 - f), 0.61 * fold, 0.5 * fold);
    b.arm(i, sign * (0.219 + 0.341 * arc + 0.094 * fall), y - 0.189 +
      0.792 * (1 - smoothstep(0.05, 0.859, f)) + 0.206 * fall,
      d + 0.064 + 0.385 * (1 - f) - 0.22 * arc + 0.383 * fall);
  }
  rebuildDerivedJoints(out);
}

export class SaddleTransfer {
  private target?: Target;
  private held = 0;
  private prepare = 0;
  private pressed = false;
  private paceHorse?: HorseLocomotion;
  private readonly gatherPose = createWorldPose();

  get prompt(): TransferPrompt | null {
    const car = this.target?.frame.car;
    if (!car || car.kind !== 'flat') return null;
    return { supply: car.supply ? 'B' : 'A', progress: Math.min(1, this.held / HOLD), launching: this.held >= HOLD };
  }
  reset() {
    this.stopAssist();
    this.held = this.prepare = 0;
    this.pressed = false;
    this.target = undefined;
  }
  press(h: HorseLocomotion) {
    if (this.held >= HOLD) return true;
    this.target = transferTarget(h);
    this.pressed = !!this.target;
    return this.pressed;
  }
  private stopAssist() {
    this.paceHorse?.stopCommand();
    this.paceHorse = undefined;
  }

  // Jaga kecepatan relatif terhadap gerbong selama tombol ditahan (termasuk
  // ketika masinis mulai mengerem). Gunakan kontrol kuda, tanpa mengubah posisi.
  matchPace(h: HorseLocomotion) {
    if (!this.pressed || !this.target) return;
    const { frame, side } = this.target;
    const { u, v } = frame.local(h.x, h.z);
    const lane = side > 0 ? 0.38 : 3.48;
    const along = Math.max(0, frame.speed + clamp(1.45 * (clamp(v, -lane, lane) - v), -2.36, 2.36));
    const lateral = clamp((clamp(Math.abs(u), 2.61, 3.49) - Math.abs(u)) * side, -0.55, 0.55);
    const s = Math.sin(frame.yaw), c = Math.cos(frame.yaw);
    h.setVelocityCommand(s * along + c * lateral, c * along - s * lateral);
    this.paceHorse = h;
  }

  release() {
    if (this.held < HOLD) {
      this.stopAssist();
      this.pressed = false;
      this.held = 0;
    }
  }

  step(dt: number, mount: HorseMountController, h: HorseLocomotion, actions: ActionMachine) {
    if (!mount.isMounted) return this.reset();
    const target = transferTarget(h, this.pressed ? this.target?.frame : undefined);
    if (!target || (this.pressed && target.side !== this.target?.side)) return this.reset();
    this.target = target;
    if (!this.pressed) return;
    if (this.held < HOLD) {
      this.held += dt;
      if (this.held >= HOLD - 1e-9) this.held = HOLD;
      return;
    }
    const { side, frame, slot } = target;
    const { u: gap, v } = frame.local(h.x, h.z);
    const along = h.vx * Math.sin(frame.yaw) + h.vz * Math.cos(frame.yaw);
    if (Math.hypot(Math.abs(gap) - 0.63, slot - v - (along - frame.speed) * FLIGHT) > 3.95)
      return this.reset();
    this.prepare += dt;
    const heading = frame.yaw - side * Math.PI / 2;
    const u = Math.min(1, this.prepare / PREP);
    gather(this.gatherPose, mount, h, heading, u);
    blendWorldPoses(mount.curRiderPose, this.gatherPose, smoothstep(0, 0.33, u), mount.curRiderPose);
    copyWorldPose(actions.curWorldPose, mount.curRiderPose);
    actions.syncLocoRootToWorldPose(actions.curWorldPose);
    if (u < 1) return;
    const { x, y, z } = actions.curWorldPose.pelvis;
    const landing = carPoint(frame, side * 0.63, slot);
    const startY = mount.saddleSeat.y;
    mount.forceUnmounted(h);
    actions.beginTraversal({ kind: 'horseLeap', ...landing, frame, heading, startY, top: GUARD,
      finishY: DECK, edge: 0, land: 0, duration: FLIGHT + RECOVER, launch: { x, y, z, vx: h.vx, vz: h.vz } });
    this.reset();
  }
}
