/**
 * Drone kamera. Tombol dan stik menentukan kecepatan yang diminta, lalu tenaga, rem, dan bobotnya yang membuat geraknya
 * halus. Kecepatannya menempel pada arah hadap, jadi berbelok sambil maju menghasilkan lengkungan yang rapi. Dihitung dengan
 * langkah tetap: rasanya sama di komputer cepat maupun lambat.
 *
 * Arah memakai derajat yang sama dengan kamera: pan 0° menghadap +z, 90° menghadap +x, tilt + mendongak.
 */
import { clamp, lerp } from './mathx';

type V3 = [number, number, number];

/** Setelan rasa terbang. Yang tanpa satuan memakai 0 sampai 100. */
export interface DroneTune {
  /** Seberapa cepat mencapai kecepatan yang diminta. */
  power: number;
  /** m/s */
  topSpeed: number;
  /** Tombol dilepas: 0 melayang jauh, 100 langsung berhenti. */
  brake: number;
  /** Kecepatan berbelok, °/s. */
  turnSpeed: number;
  turnSmooth: number;
  /** Kecepatan mendongak dan menunduk, °/s. */
  gimbalSpeed: number;
  gimbalSmooth: number;
  /** Miring saat berbelok. 0 = horizon selalu rata. */
  bank: number;
  /** Goyangan angin. */
  wind: number;
}
export type DronePresetId = 'cine' | 'normal' | 'sport';
export const DRONE_PRESETS: Record<DronePresetId, { label: string; about: string; tune: DroneTune }> = {
  cine: {
    label: 'Cine', about: 'Heavy and slow. Every start and stop is soft, made for gliding shots',
    tune: { power: 24, topSpeed: 6, brake: 40, turnSpeed: 38, turnSmooth: 72, gimbalSpeed: 28, gimbalSmooth: 72, bank: 0, wind: 0 },
  },
  normal: {
    label: 'Normal', about: 'Balanced. Follows your hands with a little weight',
    tune: { power: 48, topSpeed: 14, brake: 55, turnSpeed: 85, turnSmooth: 45, gimbalSpeed: 60, gimbalSmooth: 45, bank: 15, wind: 0 },
  },
  sport: {
    label: 'Sport', about: 'Fast and sharp, leans into the turns',
    tune: { power: 82, topSpeed: 32, brake: 78, turnSpeed: 160, turnSmooth: 22, gimbalSpeed: 120, gimbalSmooth: 22, bank: 70, wind: 0 },
  },
};
/** Batas slider, dan yang dipakai saat dibaca dari file. */
export const DRONE_LIMITS: Record<keyof DroneTune, { min: number; max: number }> = {
  power: { min: 1, max: 100 }, topSpeed: { min: 0.5, max: 120 }, brake: { min: 0, max: 100 }, turnSpeed: { min: 4, max: 360 }, turnSmooth: { min: 0, max: 100 },
  gimbalSpeed: { min: 4, max: 240 }, gimbalSmooth: { min: 0, max: 100 }, bank: { min: 0, max: 100 }, wind: { min: 0, max: 100 },
};
/** Preset yang persis sama dengan setelan ini. null = sudah diubah sendiri. */
export const presetOf = (t: DroneTune): DronePresetId | null =>
  (Object.keys(DRONE_PRESETS) as DronePresetId[]).find((id) => (Object.keys(t) as Array<keyof DroneTune>).every((k) => t[k] === DRONE_PRESETS[id].tune[k])) ?? null;

/** Yang ditekan pilot, -1 sampai 1. */
export interface DroneInput {
  forward: number;
  right: number;
  up: number;
  turn: number;
  tilt: number;
  boost: boolean;
  /** Layar yang di-zoom memperlambat belokan, supaya bidikannya tetap bisa diatur. 1 = lensa biasa. */
  zoom: number;
}
export const IDLE: DroneInput = { forward: 0, right: 0, up: 0, turn: 0, tilt: 0, boost: false, zoom: 1 };

/**
 * Bantuan terbang.
 *  - `free`: semua di tangan pilot.
 *  - `aim`: kamera menatap subjek, pilot tinggal terbang. A dan D memutarinya pada jarak yang sama.
 *  - `follow`: seperti `aim`, dan drone terbawa saat subjeknya bergerak.
 *  - `orbit`: seperti `follow`, dan drone memutari subjeknya sendiri.
 */
export type DroneAssist = 'free' | 'aim' | 'follow' | 'orbit';
export interface DroneSubject {
  /** Berganti = benda lain, jadi drone tidak ikut terseret pindah. */
  id: string;
  at: V3;
  /** Arah hadap subjek, derajat. */
  heading: number;
}
export interface DroneGuide {
  assist: DroneAssist;
  subject: DroneSubject | null;
  /** °/s, + memutar ke kanan pilot. */
  orbitSpeed: number;
  /** `follow`: ikut berputar saat subjeknya berbelok, jadi tetap di sisi yang sama. */
  turnWith: boolean;
}
export const NO_GUIDE: DroneGuide = { assist: 'free', subject: null, orbitSpeed: 0, turnWith: false };

/** Dunia di sekitar drone, supaya tidak menembus tanah dan tembok. */
export interface DroneWorld {
  floor: (x: number, y: number, z: number) => number;
  /** Jarak bebas searah vektor satuan ini, paling jauh `max`. */
  clear: (at: V3, dir: V3, max: number) => number;
}

export interface DronePose {
  eye: V3;
  tilt: number;
  pan: number;
  /** Kemiringan badan bila `bank` penuh, derajat. + = miring ke kanan. */
  lean: number;
}

const STEP = 1 / 120, DEG = Math.PI / 180, TILT = { min: -89.5, max: 80 }, RADIUS = 0.6, HOVER = 0.5, NEAREST = 1.2;
const turnTo = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;
const smoothTime = (smooth: number) => 0.035 + 0.62 * (smooth / 100) ** 1.5;

/** Pegas teredam yang sampai tepat di tujuan tanpa melewatinya. Mulai dan berhentinya halus. */
class Glide {
  v = 0;
  step(x: number, to: number, time: number, max: number, dt: number) {
    const w = 2 / Math.max(1e-3, time), k = w * dt, e = 1 / (1 + k + 0.48 * k * k + 0.235 * k ** 3), off = clamp(x - to, -max * time, max * time), end = x - off;
    const t = (this.v + w * off) * dt, next = end + (off + t) * e;
    this.v = (this.v - w * t) * e;
    if (off === 0 || (to > x) !== (next > to)) return next;
    this.v = 0;
    return to;
  }
}

export class Drone {
  /** Kecepatan searah hadapnya: maju, kanan, naik (m/s). */
  readonly vel: V3 = [0, 0, 0];
  private readonly acc: V3 = [0, 0, 0];
  private readonly pan = new Glide();
  private readonly tilt = new Glide();
  private want = { pan: 0, tilt: 0 };
  /** Letak subjek di dalam bingkai saat kamera dikunci padanya, derajat dari tengah. */
  readonly frame = { pan: 0, tilt: 0 };
  private carry: { at: V3; v: [Glide, Glide, Glide]; heading: number; hv: Glide } | null = null;
  private rest = 0;
  /** Arah yang disebut "maju" oleh tombol. */
  private ahead = 0;
  private mode: DroneAssist = 'free';
  /** Subjek yang sedang dikunci, dan seberapa erat (0 sampai 1). */
  private held = '';
  private grip = 0;

  /** Pose satu langkah sebelumnya. */
  private before: DronePose;

  constructor(readonly pose: DronePose) {
    this.before = { ...pose, eye: [...pose.eye] };
    this.want = { pan: pose.pan, tilt: pose.tilt };
    this.ahead = pose.pan;
  }

  /** Pindah ke pose ini, dan langsung melaju searah `velocity` (m/s, sumbu dunia) kalau diisi. */
  place(p: DronePose, velocity: V3 = [0, 0, 0]) {
    Object.assign(this.pose, { ...p, eye: [...p.eye] });
    this.before = { ...p, eye: [...p.eye] };
    this.want = { pan: p.pan, tilt: p.tilt };
    this.ahead = p.pan;
    this.mode = 'free';
    this.carry = null;
    this.held = '';
    this.rest = this.pan.v = this.tilt.v = this.frame.pan = this.frame.tilt = 0;
    const s = Math.sin(p.pan * DEG), c = Math.cos(p.pan * DEG);
    [this.vel[0], this.vel[1], this.vel[2]] = [velocity[0] * s + velocity[2] * c, -velocity[0] * c + velocity[2] * s, velocity[1]];
    this.acc.fill(0);
  }

  /** Gerakan mouse, derajat. + = ke kanan dan ke atas. */
  look(right: number, up: number) {
    if (this.mode !== 'free') {
      this.frame.pan = clamp(this.frame.pan - right, -60, 60);
      this.frame.tilt = clamp(this.frame.tilt + up, -45, 45);
      return;
    }
    this.want.pan -= right;
    this.want.tilt = clamp(this.want.tilt + up, TILT.min, TILT.max);
  }

  /** Kecepatan di sumbu dunia (m/s). */
  get velocity(): V3 {
    const s = Math.sin(this.ahead * DEG), c = Math.cos(this.ahead * DEG);
    return [this.vel[0] * s - this.vel[1] * c, this.vel[2], this.vel[0] * c + this.vel[1] * s];
  }
  get speed() {
    return Math.hypot(...this.vel);
  }

  /** Pose yang ditampilkan dan direkam. Di antara dua langkah, jadi gerakannya rata di layar 60 maupun 144 Hz. */
  get view(): DronePose {
    const { before: a, pose: b } = this, k = clamp(this.rest / STEP, 0, 1);
    return { eye: [lerp(a.eye[0], b.eye[0], k), lerp(a.eye[1], b.eye[1], k), lerp(a.eye[2], b.eye[2], k)], tilt: lerp(a.tilt, b.tilt, k), pan: lerp(a.pan, b.pan, k), lean: lerp(a.lean, b.lean, k) };
  }

  /** Maju sejauh `dt` detik. */
  step(dt: number, input: DroneInput, tune: DroneTune, guide: DroneGuide = NO_GUIDE, world: DroneWorld | null = null) {
    let left = this.rest + Math.min(dt, 0.5);
    while (left > STEP - 1e-9) {
      this.before = { ...this.pose, eye: [...this.pose.eye] };
      this.tick(STEP, input, tune, guide, world);
      left -= STEP;
    }
    this.rest = left;
  }

  private tick(dt: number, i: DroneInput, t: DroneTune, g: DroneGuide, world: DroneWorld | null) {
    const { pose, vel } = this, sub = g.assist === 'free' ? null : g.subject, mode = sub ? g.assist : 'free', from: V3 = [...pose.eye];
    if (sub && sub.id !== this.held) {
      this.held = sub.id;
      this.grip = 0;
      this.carry = null;
    } else if (!sub) this.held = '';
    if (sub && mode !== 'aim') this.bring(dt, sub, g.turnWith && mode === 'follow');
    else this.carry = null;

    /* Kamera: arah yang diminta, lalu diikuti dengan halus. */
    const bearing = () => {
      const [x, y, z] = sub!.at, dx = x - pose.eye[0], dz = z - pose.eye[2];
      return { pan: Math.atan2(dx, dz) / DEG, tilt: Math.atan2(y - pose.eye[1], Math.max(1e-3, Math.hypot(dx, dz))) / DEG };
    };
    const zoom = clamp(i.zoom, 0.06, 1.4), was = this.ahead, wasPan = pose.pan;
    if (sub) {
      const at = bearing();
      if (this.mode === 'free') Object.assign(this.frame, { pan: 0, tilt: 0 });
      this.frame.pan = clamp(this.frame.pan - i.turn * t.turnSpeed * 0.4 * zoom * dt, -60, 60);
      this.frame.tilt = clamp(this.frame.tilt + i.tilt * t.gimbalSpeed * 0.4 * zoom * dt, -45, 45);
      this.want = { pan: pose.pan + turnTo(pose.pan, at.pan + this.frame.pan), tilt: clamp(at.tilt + this.frame.tilt, TILT.min, TILT.max) };
      // Menoleh ke subjeknya pelan. Sesudah terkunci lebih sigap daripada tangan, supaya subjeknya tidak tertinggal.
      this.grip = Math.min(1, this.grip + dt / 1.1);
      const hold = (smooth: number) => lerp(0.42, 0.06 + smoothTime(smooth) * 0.35, this.grip ** 2), quick = lerp(Math.max(70, t.turnSpeed), 720, this.grip ** 3);
      pose.pan = this.pan.step(pose.pan, this.want.pan, hold(t.turnSmooth), quick, dt);
      pose.tilt = this.tilt.step(pose.tilt, this.want.tilt, hold(t.gimbalSmooth), quick, dt);
      this.head(at.pan, this.mode === 'free');
    } else {
      if (this.mode !== 'free') this.want = { pan: pose.pan, tilt: pose.tilt };
      this.want.pan -= i.turn * t.turnSpeed * zoom * dt;
      this.want.tilt = clamp(this.want.tilt + i.tilt * t.gimbalSpeed * zoom * dt, TILT.min, TILT.max);
      const st = smoothTime(t.turnSmooth), sg = smoothTime(t.gimbalSmooth), reach = (max: number, time: number) => max * (time + 0.12);
      // Sentakan mouse yang jauh tidak ditabung: kamera berhenti tidak lama setelah tangannya berhenti.
      this.want.pan = clamp(this.want.pan, pose.pan - reach(t.turnSpeed, st), pose.pan + reach(t.turnSpeed, st));
      this.want.tilt = clamp(this.want.tilt, pose.tilt - reach(t.gimbalSpeed, sg), pose.tilt + reach(t.gimbalSpeed, sg));
      pose.pan = this.pan.step(pose.pan, this.want.pan, st, t.turnSpeed, dt);
      pose.tilt = this.tilt.step(pose.tilt, this.want.tilt, sg, t.gimbalSpeed, dt);
      this.head(pose.pan, this.mode !== 'free');
    }
    this.mode = mode;

    /* Kecepatan yang diminta, dikejar dengan tenaga atau rem. */
    const top = t.topSpeed * (i.boost ? 1.8 : 1), len = Math.max(1, Math.hypot(i.forward, i.right)), dist = sub ? Math.hypot(sub.at[0] - pose.eye[0], sub.at[2] - pose.eye[2]) : 0;
    const want: V3 = [(i.forward / len) * top, (i.right / len) * top + (mode === 'orbit' ? g.orbitSpeed * DEG * dist : 0), clamp(i.up, -1, 1) * top * 0.5];
    const lateral = vel[1];
    this.push(dt, want, t);

    /* Gerak. Terkunci pada subjek: maju mengubah jarak, menyamping memutarinya pada jarak yang sama. */
    const eye = pose.eye;
    if (sub && dist > 1e-3) {
      const r = Math.max(Math.min(NEAREST, dist), dist - vel[0] * dt), a = this.ahead * DEG + (vel[1] * dt) / Math.max(NEAREST, dist);
      if (r > dist - vel[0] * dt + 1e-9) vel[0] = Math.min(0, vel[0]);
      eye[0] = sub.at[0] - Math.sin(a) * r;
      eye[2] = sub.at[2] - Math.cos(a) * r;
    } else {
      const s = Math.sin(this.ahead * DEG), c = Math.cos(this.ahead * DEG);
      eye[0] += (vel[0] * s - vel[1] * c) * dt;
      eye[2] += (vel[0] * c + vel[1] * s) * dt;
    }
    eye[1] += vel[2] * dt;
    if (world) this.avoid(dt, from, world);

    /* Badan miring melawan gaya samping: karena berbelok, atau karena digeser. */
    const turning = -turnTo(sub ? was : wasPan, sub ? this.ahead : pose.pan) * DEG / dt, side = (vel[1] - lateral) / dt + vel[0] * turning;
    pose.lean += (clamp(Math.atan2(side, 9.81) / DEG, -55, 55) - pose.lean) * (1 - Math.exp(-dt / 0.26));
  }

  /** Arah maju. Saat bantuannya baru dinyalakan atau dimatikan, lajunya di dunia tetap sama. */
  private head(to: number, keep: boolean) {
    if (keep) {
      const d = turnTo(this.ahead, to) * DEG, s = Math.sin(d), c = Math.cos(d);
      for (const v of [this.vel, this.acc]) [v[0], v[1]] = [v[0] * c - v[1] * s, v[0] * s + v[1] * c];
    }
    this.ahead = to;
  }

  private push(dt: number, want: V3, t: DroneTune) {
    const { vel, acc } = this, P = t.power / 100, B = t.brake / 100;
    const go = { time: lerp(0.95, 0.15, P ** 0.7), max: 1.2 + 26 * P ** 1.7 }, stop = { time: lerp(2.6, 0.12, B ** 0.6), max: 0.8 + 36 * B ** 1.7 };
    const chase = (axes: number[]) => {
      const speed = Math.hypot(...axes.map((k) => vel[k])), miss = axes.map((k) => want[k] - vel[k]);
      // Sisa yang searah laju sekarang: kurang = tenaga, kelebihan = rem. Sisanya membelokkan arah, selalu dengan tenaga.
      const dir = axes.map((k) => (speed > 1e-4 ? vel[k] / speed : 0)), along = miss.reduce((s, m, n) => s + m * dir[n], 0), slow = along < 0;
      const need = miss.map((m, n) => (m - along * dir[n]) / go.time + (slow ? Math.max(-stop.max, along / stop.time) : along / go.time) * dir[n]);
      const total = Math.hypot(...need), cap = slow ? Math.max(go.max, stop.max) : go.max, k = total > cap ? cap / total : 1, soft = clamp((slow ? stop : go).time / 4, 0.025, 0.2);
      axes.forEach((a, n) => {
        acc[a] += (need[n] * k - acc[a]) * (1 - Math.exp(-dt / soft));
        vel[a] += acc[a] * dt;
        if (want[a] === 0 && Math.abs(vel[a]) < 2e-3 && Math.abs(acc[a]) < 0.02) vel[a] = acc[a] = 0;
      });
    };
    chase([0, 1]);
    chase([2]);
  }

  /** Drone terbawa gerak subjeknya, dengan sedikit bobot. */
  private bring(dt: number, sub: DroneSubject, turn: boolean) {
    this.carry ??= { at: [...sub.at], v: [new Glide(), new Glide(), new Glide()], heading: sub.heading, hv: new Glide() };
    const c = this.carry, { eye } = this.pose, old: V3 = [...c.at], h = c.heading;
    for (let k = 0; k < 3; k++) c.at[k] = c.v[k].step(c.at[k], sub.at[k], 0.22, 1e4, dt);
    c.heading = c.hv.step(c.heading, c.heading + turnTo(c.heading, sub.heading), 0.5, 720, dt);
    const a = turn ? (c.heading - h) * DEG : 0, x = eye[0] - old[0], z = eye[2] - old[2];
    eye[0] = c.at[0] + x * Math.cos(a) + z * Math.sin(a);
    eye[1] += c.at[1] - old[1];
    eye[2] = c.at[2] - x * Math.sin(a) + z * Math.cos(a);
  }

  private avoid(dt: number, from: V3, world: DroneWorld) {
    const { eye } = this.pose, move: V3 = [eye[0] - from[0], 0, eye[2] - from[2]], len = Math.hypot(move[0], move[2]);
    if (len > 1e-6) {
      const free = (x: number, z: number) => {
        const l = Math.hypot(x, z);
        return l < 1e-7 ? 1 : clamp((world.clear(from, [x / l, 0, z / l], l + RADIUS) - RADIUS) / l, 0, 1);
      };
      // Tiap sumbu diperiksa sendiri: jaraknya terjaga juga saat menyerempet, dan drone menyusuri tembok, bukan menempel.
      const fx = free(move[0], 0), fz = free(0, move[2]), corner = fx === 1 && fz === 1 ? free(move[0], move[2]) : 1;
      if (Math.min(fx, fz, corner) < 1) {
        const x = move[0] * fx * corner, z = move[2] * fz * corner, k = Math.exp(-dt / 0.05);
        eye[0] = from[0] + x;
        eye[2] = from[2] + z;
        const s = Math.sin(this.ahead * DEG), c = Math.cos(this.ahead * DEG), f = (x * s + z * c) / dt, r = (-x * c + z * s) / dt;
        this.vel[0] = lerp(f, this.vel[0], k);
        this.vel[1] = lerp(r, this.vel[1], k);
      }
    }
    // Melihat sepertiga detik ke depan, jadi lereng yang menanjak sudah didaki sebelum tersentuh.
    const here = world.floor(eye[0], eye[1], eye[2]), k = 0.35 / dt, soon = world.floor(eye[0] + (eye[0] - from[0]) * k, eye[1], eye[2] + (eye[2] - from[2]) * k), low = Math.max(here + HOVER, soon + HOVER * 0.5);
    if (eye[1] < low) {
      eye[1] = Math.max(here + HOVER * 0.4, lerp(low, eye[1], Math.exp(-dt / 0.16)));
      this.vel[2] = Math.max(0, this.vel[2]);
    }
  }
}
