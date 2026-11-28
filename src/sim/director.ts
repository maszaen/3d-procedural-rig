/**
 * director.ts — API untuk AI sutradara film + Skenario Preset Sinematik.
 *
 * Sutradara cukup memerintahkan BADAN (titik tujuan, kecepatan, arah hadap, lompat, tabrakan, ragdoll, revive).
 * Kaki, tangan, kepala, jatuh tepi, pendaratan (ringan/berat/roll), ragdoll, dan bangkit dihitung otomatis!
 */
import { Locomotion } from './locomotion';
import { Rig, LimbName, LimbSpec, HeadSpec } from './rig';
import { Expression, Viseme } from './face';
import { POINT_A, POINT_B } from './world';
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

export interface PresetFilmScene {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  steps: Step[];
}

export const PRESET_FILM_SCENES: PresetFilmScene[] = [
  {
    id: 'full_stunt_cycle',
    title: 'Scene 0: Siklus Stunt Utuh (Jump, Fall, Roll, Ragdoll & Revive)',
    subtitle: 'Tangga → Terjun Dek +1.62m (Roll) → Lompat Dihantam di Udara → Ragdoll → Bangkit → Lari',
    description:
      'Mendemonstrasikan siklus lengkap: naik ke dek +1.62m, lari terjun melewati tepi ke Parkour Roll, lanjut lompat lalu terkena tabrakan di udara (Aturan #3: langsung Ragdoll), diam, bangkit otomatis sesuai orientasi rebah, dan lanjut berlari.',
    steps: [
      { do: 'releaseAll', blendTime: 0.1 },
      { do: 'teleport', x: 3.4, z: -4.8, heading: 90 },
      { do: 'wait', t: 0.25 },
      { do: 'moveTo', x: 9.4, z: -4.8, speed: 3.6 },
      { do: 'moveTo', x: 12.6, z: -4.8, speed: 4.2 },
      { do: 'wait', t: 0.35 },
      { do: 'moveTo', x: 6.0, z: 2.0, speed: 4.5 },
      { do: 'jump', height: 0.38 },
      { do: 'moveTo', x: 1.5, z: 2.0, speed: 4.5 },
      { do: 'hit', vx: -5.2, vy: 0.35, vz: 1.6, forceRagdoll: true, waitSettle: true },
      { do: 'moveTo', x: 0, z: 2.0, speed: 2.6 },
      { do: 'face', deg: 0 },
      { do: 'expression', name: 'excited', intensity: 1 },
      { do: 'wait', t: 1.0 },
      { do: 'stop' },
    ],
  },
  {
    id: 'stairs_ramp',
    title: 'Scene 1: Sirkuit Tangga & Sapa Kamera',
    subtitle: 'Tangga Berundak 9 Undakan → Override di Puncak → Turun Hermite Ramp',
    description:
      'AI Sutradara hanya mengirim koordinat badan. Karakter mendaki 9 anak tangga tanpa selip kaki, menyapa kamera di dek +1.62m, lalu turun mulus lewat tanjakan kurva Hermite.',
    steps: [
      { do: 'releaseAll', blendTime: 0.1 },
      { do: 'teleport', x: 3.4, z: -4.8, heading: 90 },
      { do: 'wait', t: 0.35 },
      { do: 'moveTo', x: 9.4, z: -4.8, speed: 1.9 },
      { do: 'face', deg: 0 },
      { do: 'limb', limb: 'rightArm', pitch: 165, abduct: 24, flex: 26, blendTime: 0.25 },
      { do: 'head', yaw: -18, pitch: 12, blendTime: 0.25 },
      { do: 'wait', t: 1.7 },
      { do: 'releaseAll', blendTime: 0.3 },
      { do: 'face', deg: null },
      { do: 'moveTo', x: 9.4, z: -2.1, speed: 2.1 },
      { do: 'moveTo', x: 0.6, z: -2.1, speed: 3.3 },
      { do: 'stop' },
    ],
  },
  {
    id: 'sprint_hop',
    title: 'Scene 2: Analogi Tongkat & Sprint Micro-Hop',
    subtitle: 'Jembatan Tangga → Sprint 6.8 m/s (Fase Terbang) → Selebrasi',
    description:
      'Mendemonstrasikan condong Froude di jembatan tangga Utara lalu sprint 6.8 m/s dari Titik A ke B dengan lompatan kecil di akhir tiap langkah.',
    steps: [
      { do: 'releaseAll', blendTime: 0.1 },
      { do: 'teleport', x: -5.4, z: -9.2, heading: 90 },
      { do: 'moveTo', x: 2.6, z: -9.2, speed: 2.3 },
      { do: 'moveTo', x: POINT_A.x, z: POINT_A.z, speed: 4.6 },
      { do: 'wait', t: 0.45 },
      { do: 'moveTo', x: POINT_B.x, z: POINT_B.z, speed: 6.8 },
      { do: 'face', deg: 0 },
      { do: 'limb', limb: 'leftArm', pitch: 168, abduct: 26, flex: 18 },
      { do: 'limb', limb: 'rightArm', pitch: 168, abduct: 26, flex: 18 },
      { do: 'head', pitch: 16 },
      { do: 'wait', t: 1.8 },
      { do: 'releaseAll', blendTime: 0.35 },
      { do: 'face', deg: null },
      { do: 'stop' },
    ],
  },
  {
    id: 'boulders_trek',
    title: 'Scene 3: Ekspedisi Batu Bertingkat',
    subtitle: 'Adaptasi Telapak di Batu → Puncak +0.95m → Tunjuk Target IK',
    description:
      'Meniti jalur batu bertingkat di Kuadran Barat hingga puncak batu besar (+0.95m), menunjuk arah depan memakai target IK, lalu kembali ke panggung utama.',
    steps: [
      { do: 'releaseAll', blendTime: 0.1 },
      { do: 'teleport', x: -2.2, z: -2.0, heading: -90 },
      { do: 'moveTo', x: -5.6, z: -2.4, speed: 1.8 },
      { do: 'moveTo', x: -9.5, z: -0.4, speed: 1.8 },
      { do: 'face', deg: 115 },
      { do: 'limb', limb: 'leftArm', target: [0.22, 1.38, 0.56], space: 'body', blendTime: 0.3 },
      { do: 'head', yaw: 14, pitch: 8, blendTime: 0.3 },
      { do: 'wait', t: 1.8 },
      { do: 'releaseAll', blendTime: 0.3 },
      { do: 'face', deg: null },
      { do: 'moveTo', x: -6.6, z: 2.4, speed: 2.1 },
      { do: 'moveTo', x: 0, z: 2, speed: 2.8 },
      { do: 'face', deg: 0 },
      { do: 'wait', t: 0.5 },
      { do: 'face', deg: null },
      { do: 'stop' },
    ],
  },
  {
    id: 'coupled_demo',
    title: 'Scene 4: Demo Reaksi Override Berantai (FK & IK)',
    subtitle: 'Tendang Tinggi (Geser Panggul) → Raih Tangan IK → Tatap Titik 3D',
    description:
      'Memperlihatkan bagaimana override kaki menggeser tumpuan panggul & memiringkan torso ke belakang, serta override meraih IK memuntir bahu & dada.',
    steps: [
      { do: 'releaseAll', blendTime: 0.1 },
      { do: 'teleport', x: 0, z: 2, heading: 0 },
      { do: 'wait', t: 0.4 },
      { do: 'limb', limb: 'rightLeg', pitch: 82, abduct: 6, flex: 8, blendTime: 0.3 },
      { do: 'wait', t: 1.6 },
      { do: 'releaseAll', blendTime: 0.3 },
      { do: 'wait', t: 0.5 },
      { do: 'limb', limb: 'rightArm', target: [-0.18, 1.36, 0.6], space: 'body', blendTime: 0.3 },
      { do: 'head', lookAt: [-1.2, 1.5, 6.0], blendTime: 0.3 },
      { do: 'wait', t: 1.6 },
      { do: 'releaseAll', blendTime: 0.35 },
      { do: 'stop' },
    ],
  },
  {
    id: 'high_speed_circuit',
    title: 'Scene 5: Sirkuit Sprint Kecepatan Tinggi (7.4 m/s)',
    subtitle: 'Sprint Maksimum → Juke Balik Arah Tajam → Tangga 6.2 m/s → Turun Ramp 7.2 m/s',
    description:
      'Uji stres kecepatan tinggi penuh: sprint lurus 7.4 m/s, banting arah 180° bebas selip, terjang naik 9 anak tangga, potong dek +1.62m, meluncur turun tanjakan Hermite 7.2 m/s, dan rem otomatis presisi di tengah panggung.',
    steps: [
      { do: 'releaseAll', blendTime: 0.1 },
      { do: 'teleport', x: -9.5, z: 7.0, heading: 90 },
      { do: 'moveTo', x: 9.2, z: 7.0, speed: 7.4 },
      { do: 'moveTo', x: -3.5, z: 7.0, speed: 7.4 },
      { do: 'moveTo', x: 1.2, z: -4.8, speed: 6.8 },
      { do: 'moveTo', x: 9.4, z: -4.8, speed: 6.2 },
      { do: 'moveTo', x: 9.2, z: -2.1, speed: 5.8 },
      { do: 'moveTo', x: 0.4, z: -2.1, speed: 7.2 },
      { do: 'moveTo', x: 0, z: 2.0, speed: 6.8 },
      { do: 'face', deg: 0 },
      { do: 'wait', t: 0.6 },
      { do: 'face', deg: null },
      { do: 'stop' },
    ],
  },
];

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
