/**
 * director.ts — API untuk AI sutradara film + Skenario Preset Sinematik.
 *
 * Sutradara cukup memerintahkan BADAN (titik tujuan, kecepatan, arah hadap, lompat, tabrakan, ragdoll, revive).
 * Kaki, tangan, kepala, jatuh tepi, pendaratan (ringan/berat/roll), ragdoll, dan bangkit dihitung otomatis!
 */
import { Locomotion } from './locomotion';
import { Rig, LimbName, LimbSpec, HeadSpec } from './rig';
import { Expression, Viseme } from './face';
import type { ActionMachine, JumpOptions } from './actionMachine';

export type Step =
  | { do: 'moveTo'; x: number; z: number; speed?: number }
  | { do: 'moveBy'; dx: number; dz: number; speed?: number }
  | { do: 'velocity'; vx: number; vz: number; t?: number }
  | { do: 'wait'; t: number }
  | { do: 'stop' }
  | { do: 'face'; deg: number | null }
  | { do: 'faceToPoint'; x: number; z: number }
  | { do: 'teleport'; x: number; z: number; y?: number; heading?: number }
  | { do: 'speed'; v: number }
  | ({ do: 'jump' } & JumpOptions)
  | { do: 'hit'; vx: number; vy?: number; vz: number; forceRagdoll?: boolean; fatal?: boolean; waitSettle?: boolean }
  | { do: 'explode'; x: number; y: number; z: number; radius?: number; force?: number; waitSettle?: boolean }
  | { do: 'ragdoll'; fatal?: boolean; waitSettle?: boolean }
  | { do: 'revive' }
  | ({ do: 'limb'; limb: LimbName } & LimbSpec)
  | { do: 'releaseLimb'; limb: LimbName; blendTime?: number }
  | ({ do: 'head' } & HeadSpec)
  | { do: 'releaseHead'; blendTime?: number }
  | { do: 'releaseAll'; blendTime?: number }
  | { do: 'expression'; name: Expression; intensity?: number }
  | { do: 'say'; text: string; rate?: number }
  | { do: 'viseme'; v: Viseme; weight?: number };

const DEG = Math.PI / 180;

export class Director {
  speed = 1.8;
  actions: ActionMachine | null = null;
  private steps: Step[] = [];
  private i = 0;
  private active = false;
  private loop = false;
  private started = false;
  private timer = 0;
  private resolve: (() => void) | null = null;
  onStep: ((s: Step, index: number) => void) | null = null;

  constructor(public loco: Locomotion, public rig: Rig, actions?: ActionMachine) {
    this.actions = actions ?? null;
  }

  getSteps(): Step[] {
    return this.steps;
  }
  getActiveStepIndex(): number {
    return this.active ? this.i : -1;
  }

  /* ───────── perintah tingkat-BADAN & Stunt ───────── */
  moveTo(x: number, z: number, speed?: number) {
    return this.run([{ do: 'moveTo', x, z, speed }]);
  }
  moveBy(dx: number, dz: number, speed?: number) {
    return this.run([{ do: 'moveBy', dx, dz, speed }]);
  }
  jump(opts: JumpOptions = {}) {
    this.actions?.triggerJump(opts);
  }
  hit(vx: number, vy = 1.2, vz = 0, forceRagdoll = false) {
    this.actions?.applyImpact({ vx, vy, vz, forceRagdoll });
  }
  explode(x: number, y: number, z: number, radius = 6.5, force = 11.5) {
    this.actions?.applyExplosion(x, y, z, radius, force);
  }
  ragdoll(fatal = false) {
    this.actions?.triggerRagdoll(fatal);
  }
  revive() {
    this.actions?.revive();
  }
  setVelocity(vx: number, vz: number) {
    this.cancel();
    this.loco.setVelocity(vx, vz);
  }
  stop() {
    this.cancel();
    this.loco.stopCommand();
  }
  faceTo(deg: number | null) {
    this.loco.faceTo(deg === null ? null : deg * DEG);
  }
  teleport(x: number, z: number, headingDeg?: number, y = 0) {
    this.cancel();
    this.loco.reset(x, z, headingDeg === undefined ? this.loco.heading : headingDeg * DEG, y);
    this.actions?.reset();
  }
  setSpeed(v: number) {
    this.speed = v;
  }
  wait(t: number) {
    return this.run([{ do: 'wait', t }]);
  }

  /* ───────── override anggota gerak ───────── */
  limb(name: LimbName, spec: LimbSpec) {
    this.rig.setLimb(name, spec);
  }
  releaseLimb(name: LimbName, blendTime?: number) {
    this.rig.clearLimb(name, blendTime);
  }
  head(spec: HeadSpec) {
    this.rig.setHead(spec);
  }
  expression(name: Expression, intensity = 1) {
    this.rig.face.setExpression(name, intensity);
  }
  say(text: string, rate = 1) {
    this.rig.face.say(text, rate);
  }
  viseme(v: Viseme, weight = 1) {
    this.rig.face.setViseme(v, weight);
  }
  releaseHead(blendTime?: number) {
    this.rig.clearHead(blendTime);
  }
  releaseAll(blendTime?: number) {
    this.rig.clearAll(blendTime);
  }

  getState() {
    const L = this.loco;
    return {
      x: L.x,
      z: L.z,
      y: L.pelvisY,
      headingDeg: (L.heading * 180) / Math.PI,
      speed: L.speed,
      gait: L.gaitLabel,
      actionState: this.actions?.state ?? 'grounded',
      actionLabel: this.actions?.label ?? L.gaitLabel,
      fallDist: this.actions?.actualFallDistance ?? 0,
      leanDeg: (L.leanF * 180) / Math.PI,
      flight: L.flight,
      scriptRunning: this.active,
      scriptStep: this.active ? this.i : -1,
    };
  }

  run(steps: Step[], opts: { loop?: boolean } = {}): Promise<void> {
    this.cancel();
    this.steps = steps.slice();
    this.i = 0;
    this.started = false;
    this.timer = 0;
    this.loop = !!opts.loop;
    this.active = this.steps.length > 0;
    return new Promise<void>((res) => {
      this.resolve = res;
      if (!this.active) res();
    });
  }
  cancel() {
    if (!this.active && !this.resolve) return;
    this.active = false;
    const r = this.resolve;
    this.resolve = null;
    if (r) r();
  }
  get running() {
    return this.active;
  }

  private advance() {
    this.i++;
    this.started = false;
    this.timer = 0;
    if (this.i >= this.steps.length) {
      if (this.loop) this.i = 0;
      else {
        this.active = false;
        const r = this.resolve;
        this.resolve = null;
        if (r) r();
      }
    }
  }

  tick(dt: number) {
    if (!this.active) return;
    for (let guard = 0; guard < 64 && this.active; guard++) {
      const s = this.steps[this.i];
      if (!this.started) {
        this.started = true;
        if (this.onStep) this.onStep(s, this.i);
        this.begin(s);
      }
      if (this.isDone(s, dt)) this.advance();
      else break;
    }
  }

  private begin(s: Step) {
    const L = this.loco;
    switch (s.do) {
      case 'moveTo':
        L.moveTo(s.x, s.z, s.speed ?? this.speed);
        break;
      case 'moveBy':
        L.moveTo(L.x + s.dx, L.z + s.dz, s.speed ?? this.speed);
        break;
      case 'velocity':
        L.setVelocity(s.vx, s.vz);
        break;
      case 'stop':
        L.stopCommand();
        break;
      case 'face':
        L.faceTo(s.deg === null ? null : s.deg * DEG);
        break;
      case 'faceToPoint':
        L.faceTo(Math.atan2(s.x - L.x, s.z - L.z));
        break;
      case 'teleport':
        L.reset(s.x, s.z, s.heading === undefined ? L.heading : s.heading * DEG, s.y ?? 0);
        this.actions?.reset();
        break;
      case 'speed':
        this.speed = s.v;
        break;
      case 'jump':
        this.actions?.triggerJump({ power: s.power, height: s.height, toX: s.toX, toZ: s.toZ });
        break;
      case 'hit':
        this.actions?.applyImpact({
          vx: s.vx,
          vy: s.vy ?? 1.2,
          vz: s.vz,
          forceRagdoll: s.forceRagdoll,
          fatal: s.fatal,
        });
        break;
      case 'explode':
        this.actions?.applyExplosion(s.x, s.y, s.z, s.radius ?? 6.5, s.force ?? 11.5);
        break;
      case 'ragdoll':
        this.actions?.triggerRagdoll(s.fatal);
        break;
      case 'revive':
        this.actions?.revive();
        break;
      case 'limb': {
        const { do: _d, limb, ...spec } = s;
        void _d;
        this.rig.setLimb(limb, spec);
        break;
      }
      case 'releaseLimb':
        this.rig.clearLimb(s.limb, s.blendTime);
        break;
      case 'head': {
        const { do: _d, ...spec } = s;
        void _d;
        this.rig.setHead(spec);
        break;
      }
      case 'releaseHead':
        this.rig.clearHead(s.blendTime);
        break;
      case 'expression':
        this.rig.face.setExpression(s.name, s.intensity ?? 1);
        break;
      case 'say':
        this.rig.face.say(s.text, s.rate ?? 1);
        break;
      case 'viseme':
        this.rig.face.setViseme(s.v, s.weight ?? 1);
        break;
      case 'releaseAll':
        this.rig.clearAll(blendTimeOrDefault(s.blendTime));
        break;
      default:
        break;
    }
  }

  private isDone(s: Step, dt: number) {
    switch (s.do) {
      case 'moveTo':
      case 'moveBy': {
        if (this.actions && this.actions.state !== 'grounded') {
          this.timer += dt;
          // Tunggu sampai mendarat / bangkit selesai (atau timeout anti-macet 10 dtk)
          return this.timer > 10;
        }
        return this.loco.cmd.mode !== 'target';
      }
      case 'jump': {
        this.timer += dt;
        if (!this.actions) return true;
        return (this.timer > 0.05 && this.actions.state === 'grounded') || this.timer > 6;
      }
      case 'hit':
      case 'explode':
      case 'ragdoll': {
        if (!s.waitSettle || !this.actions) return true;
        this.timer += dt;
        return (this.timer > 0.1 && this.actions.state === 'grounded') || this.timer > 10;
      }
      case 'revive': {
        if (!this.actions) return true;
        this.timer += dt;
        return this.actions.state === 'grounded' || this.timer > 4;
      }
      case 'velocity':
        if (s.t === undefined) return true;
        this.timer += dt;
        if (this.timer >= s.t) {
          this.loco.stopCommand();
          return true;
        }
        return false;
      case 'wait':
        this.timer += dt;
        return this.timer >= s.t;
      default:
        return true;
    }
  }
}

function blendTimeOrDefault(b?: number) {
  return b ?? 0.3;
}
