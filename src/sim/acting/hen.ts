/** Pemain ayam: cara menulisnya sama dengan `Human`, waktu dalam frame, letak di ruang set. Kepala diam di udara selagi badannya melangkah. */
import * as T from 'three';
import { HEN, type HenModel } from '../../assets/hen';
import { clamp, lerp, smoothNoise, smoothstep } from '../mathx';
import { Channel, Channels, type Snap } from './curve';
import type { V3 } from './human';

const DEG = Math.PI / 180, BASE = {
  x: 0, y: 0, z: 0, yaw: 0,
  /** tinggi badan: 1 = kaki lurus, 0 = mengeram di tanah */
  up: 0.82,
  /** badan: menungging +, miring kiri +, salto depan, guling */
  pitch: 0, roll: 0, spin: 0, tumble: 0, sq: 0,
  /** kepala terhadap tempat biasanya: kiri, atas, depan (m) */
  nx: 0, ny: 0, nz: 0, hy: 0, hp: 0, hr: 0, hsq: 0,
  beak: 0, comb: 0, tail: 0,
  /** menganga lebar: paruhnya membesar, rongga mulutnya kelihatan. 0..1 */
  gape: 0,
  /** sayap: 0 = terlipat, 1 = terbentang mendatar, 1.8 = ke atas. `fold` = ujung menekuk ke depan */
  wl: 0, wr: 0, fl: 0, fr: 0,
  /** kelopak 0..1 (tidak pernah 0), alis: galak − memelas +, tinggi alis, pupil */
  lid: 0.42, brow: 0, browY: 0, pupil: 1,
  /** benjolan di leher: letak 1 = tenggorokan, 0 = perut, −1 = tidak ada. perut menggembung */
  lump: -1, belly: 0,
  air: 0, bobbing: 1, life: 1, thick: 1,
};
export type HenKey = keyof typeof BASE;
export type HenPose = Partial<Record<HenKey, number>> & { W?: number; N?: V3 };
interface Flap { t0: number; t1: number; hz: number; amp: number; mid: number }
interface Layer { key: HenKey; t0: number; t1: number; fn: (t: number, u: number) => number; set: boolean }

const Y = new T.Vector3(0, 1, 0), va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), q = new T.Quaternion(), qs = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3();
const ROW = 9;

export class Hen {
  readonly body = new Channels<HenKey>(BASE);
  private hops: Array<{ t0: number; t1: number; h: number }> = [];
  private flaps: Flap[] = [];
  private layers: Layer[] = [];
  private gazes: Array<{ t: number; to: null | ((t: number) => T.Vector3) }> = [];
  /** Saat pose dipotong langsung: leher yang tertinggal tidak terbawa melewatinya. */
  private cuts: number[] = [];
  private carries: Array<{ t0: number; t1: number; at: (t: number) => { p: T.Vector3; yaw: number } }> = [];
  private rows = new Float32Array(0);
  private from = 0;
  private to = 0;
  constructor(readonly id: string, readonly home: { x: number; y: number; z: number; yaw: number; scale?: number; seed?: number }, public space?: (t: number) => T.Matrix4) {
    for (const k of ['x', 'y', 'z', 'yaw'] as const) this.body.ch[k] = new Channel(home[k]);
  }
  pose(t: number, p: HenPose, d = 3, kind: Snap = 'snap') {
    const { W, N, ...rest } = p;
    if (W !== undefined) { rest.wl = W; rest.wr = W; }
    if (N) { rest.nx = N[0]; rest.ny = N[1]; rest.nz = N[2]; }
    if (kind === 'cut') this.cuts.push(t);
    this.body.to(t, rest, d, kind);
    return this;
  }
  kick(t: number, k: HenKey, amp: number, hz = 7, fade = 4) { this.body.ch[k].kick(t, amp, hz, fade); return this; }
  buzz(t0: number, t1: number, k: HenKey, amp: number, hz = 12) { this.body.ch[k].buzz(t0, t1, amp, hz, t0); return this; }
  hop(t0: number, frames: number, h: number) { this.hops.push({ t0, t1: t0 + frames, h }); return this; }
  /** Mengepak. */
  flap(t0: number, t1: number, hz = 9, amp = 0.75, mid = 1) { this.flaps.push({ t0, t1, hz, amp, mid }); return this; }
  layer(key: HenKey, t0: number, t1: number, fn: (t: number, u: number) => number, set = false) { this.layers.push({ key, t0, t1, fn, set }); return this; }
  gaze(t: number, to: null | V3 | ((t: number) => T.Vector3)) { this.gazes.push({ t, to: Array.isArray(to) ? () => vc.set(...to).clone() : to }); this.gazes.sort((a, b) => a.t - b.t); return this; }
  /** Dipegang tokoh lain: tengah badannya di titik dunia ini. */
  carry(t0: number, t1: number, at: (t: number) => { p: T.Vector3; yaw: number }) { this.carries.push({ t0, t1, at }); return this; }
  private held(t: number) { return this.carries.find((c) => t >= c.t0 && t < c.t1); }
  /** Mematuk ke bawah atau ke depan: maju tiga frame, balik. */
  peck(t: number, reach: V3 = [0, -0.24, 0.1], pitch = -58) {
    return this.pose(t - 2.5, { N: [-reach[0] * 0.2, 0.05 - reach[1] * 0.12, -0.06], hp: 14 }, 2.5).pose(t, { N: reach, hp: pitch, beak: 0.5 }, 1.6, 'slam').pose(t + 1.8, { beak: 0 }, 1).pose(t + 2.4, { N: [0, 0, 0], hp: 0 }, 2.6, 'pop');
  }
  private get(k: HenKey, t: number) {
    let x = this.body.ch[k].at(t);
    for (const l of this.layers) if (l.key === k && t >= l.t0 && t <= l.t1) { const w = l.set ? 1 : Math.min(1, (t - l.t0) / 1.5, (l.t1 - t) / 1.5), f = l.fn(t - l.t0, (t - l.t0) / (l.t1 - l.t0)); x = l.set ? lerp(x, f, w) : x + f * w; }
    return x;
  }
  private height(t: number) { let y = this.get('y', t); for (const h of this.hops) if (t > h.t0 && t < h.t1) { const u = (t - h.t0) / (h.t1 - h.t0); y += h.h * 4 * u * (1 - u); } return y; }
  private flying(t: number) { return !!this.held(t) || this.hops.some((h) => t > h.t0 && t < h.t1) || this.body.ch.air.at(t) > 0.5; }

  prepare(from: number, to: number) {
    this.from = Math.floor(from); this.to = Math.ceil(to);
    const n = this.to - this.from + 1, rows = (this.rows = new Float32Array(n * ROW)), s = this.home.scale ?? 1, SUB = 4;
    const at = (t: number, k: number) => { const a = this.get('yaw', t) * DEG; return [this.get('x', t) + Math.cos(a) * k * HEN.hip * s, this.get('z', t) - Math.sin(a) * k * HEN.hip * s]; };
    const feet = [1, -1].map((k) => { const [x, z] = at(this.from, k); return { k, x, z, fx: x, fz: z, u: 1, lift: 0, pitch: 0 }; });
    let far = 0, px = this.get('x', this.from), pz = this.get('z', this.from), pace = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < SUB; j++) {
        const t = this.from + i - 1 + (j + 1) / SUB, x = this.get('x', t), z = this.get('z', t), vx = (x - px) * SUB, vz = (z - pz) * SUB, speed = Math.hypot(vx, vz) / s, cut = Math.hypot(x - px, z - pz) > 0.4;
        far += speed / SUB; px = x; pz = z; pace += (speed - pace) * 0.3;
        const fly = this.flying(t);
        feet.forEach((f, m) => {
          const [hx, hz] = at(t, f.k), o = feet[1 - m];
          if (fly || cut) { f.x = f.fx = hx; f.z = f.fz = hz; f.u = 1; f.lift = 0; f.pitch = 0; return; }
          if (f.u < 1) {
            f.u = Math.min(1, f.u + 1 / SUB / 2.6);
            const ex = f.u * f.u * (3 - 2 * f.u), lead = 2.6 * (1 - f.u) + 1.4;
            f.x = lerp(f.fx, hx + vx * lead, ex); f.z = lerp(f.fz, hz + vz * lead, ex);
            f.lift = s * (0.045 + 0.05 * clamp(speed / 0.08, 0, 1)) * Math.sin(Math.PI * f.u); f.pitch = 48 * Math.sin(Math.PI * f.u);
            if (f.u >= 1) f.lift = f.pitch = 0;
            return;
          }
          const off = Math.hypot(hx - f.x, hz - f.z) / s;
          if (off > 0.035 && (o.u >= 1 || (speed > 0.05 && o.u > 0.7))) { f.fx = f.x; f.fz = f.z; f.u = 0; }
        });
      }
      rows.set([...feet.flatMap((f) => [f.x, f.z, f.lift]), far, pace, feet[0].pitch - feet[1].pitch], i * ROW);
    }
    return this;
  }
  private row(t: number, k: number) {
    const f = clamp(t - this.from, 0, this.to - this.from), i = Math.floor(f), j = Math.min(i + 1, this.to - this.from);
    return this.rows.length ? lerp(this.rows[i * ROW + k], this.rows[j * ROW + k], f - i) : 0;
  }
  /** Tengah kepala di ruang set. */
  headAt(t: number) {
    const grip = this.held(t);
    if (grip) { const { p, yaw } = grip.at(t), o = this.space ? p.clone().applyMatrix4(this.space(t).invert()) : p.clone(), r = yaw * DEG; return o.add(new T.Vector3(Math.sin(r) * 0.2, 0.26, Math.cos(r) * 0.2)); }
    const s = this.home.scale ?? 1, a = this.get('yaw', t) * DEG, f = (HEN.neck[2] + HEN.rest[2] + this.get('nz', t)) * s, l = this.get('nx', t) * s;
    return new T.Vector3(this.get('x', t) + Math.sin(a) * f + Math.cos(a) * l, this.height(t) + s * (0.02 + HEN.leg * this.get('up', t) + 0.13 + HEN.neck[1] + HEN.rest[1] + this.get('ny', t)), this.get('z', t) + Math.cos(a) * f - Math.sin(a) * l);
  }

  draw(t: number, m: HenModel) {
    let after = -Infinity;
    for (const c of this.cuts) if (c <= t && c > after) after = c;
    const g = (k: HenKey, late = 0) => this.get(k, Math.max(t - late, Math.min(t, after + 1e-3))), s = this.home.scale ?? 1, seed = this.home.seed ?? 1, life = g('life'), wob = (n: number, hz = 0.7) => smoothNoise((t / 24) * hz * 2, seed * 9 + n) * life;
    const far = this.row(t, 6), pace = this.row(t, 7), walk = clamp(pace / 0.02, 0, 1) * g('bobbing'), grip = this.held(t)?.at(t), yaw = (grip ? grip.yaw : g('yaw')) * DEG, sp = this.space?.(t);
    const root = m.root;
    root.position.set(g('x'), this.height(t), g('z'));
    root.quaternion.setFromAxisAngle(Y, yaw);
    root.scale.setScalar(s);
    if (grip) root.position.copy(grip.p).add(va.set(0, -s * (0.02 + HEN.leg * g('up') + 0.125), 0));
    else if (sp) { root.position.applyMatrix4(sp); sp.decompose(va, qs, one); root.quaternion.premultiply(qs); }
    // Semua di bawah ini di ruang badan ayam: +z depan, y = 0 lantai.
    const breath = Math.sin((t / 24) * 3.1 + seed) * life, up = g('up'), legH = 0.02 + HEN.leg * up, waddle = Math.sin(far * 26) * walk;
    const cy = legH + 0.125 + 0.007 * Math.abs(waddle), spin = g('spin'), tumble = g('tumble'), sq = g('sq') + 0.012 * breath, belly = g('belly');
    m.body.position.set(0.008 * waddle, cy, 0);
    m.body.quaternion.setFromEuler(e.set((g('pitch', 0.3) + spin + 2 * walk * Math.sin(far * 52)) * DEG, 0, (-g('roll', 0.3) - 7 * waddle + tumble) * DEG, 'YXZ'));
    const wide = 1 / Math.sqrt(Math.max(0.4, 1 + sq)) * (1 + 0.42 * belly);
    m.body.scale.set(wide, (1 + sq) * (1 + 0.34 * belly), wide);
    // Kepala: titik diam di udara, lalu melompat maju tiap langkah.
    const phase = (far * 26) / Math.PI, step = phase - Math.floor(phase), glide = (step < 0.3 ? smoothstep(0, 0.3, step) : 1 - (step - 0.3) / 0.7) - 0.5;
    const whole = q.setFromEuler(e.set(spin * DEG, 0, tumble * DEG, 'YXZ'));
    vb.set(HEN.rest[0] + g('nx', 0.5) + wob(1) * 0.006, HEN.rest[1] + g('ny', 0.5) + 0.004 * breath, HEN.rest[2] + g('nz', 0.5) + 0.062 * glide * walk);
    const baseN = va.set(...HEN.neck).multiply(m.body.scale).applyQuaternion(m.body.quaternion).add(m.body.position).clone();
    const headP = vb.applyQuaternion(whole).add(vc.set(...HEN.neck).applyQuaternion(whole)).add(m.body.position).clone();
    m.head.position.copy(headP);
    const look = this.look(t, yaw, sp), hs = g('hsq');
    m.head.quaternion.copy(whole).multiply(q.setFromEuler(e.set(-(g('hp', 0.4) + wob(2) * 2) * DEG, (g('hy', 0.4) + look.turn + wob(3) * 3) * DEG, -(g('hr', 0.4) + wob(4) * 2) * DEG, 'YXZ')));
    m.head.scale.set(1 / Math.sqrt(1 + hs), 1 + hs, 1 / Math.sqrt(1 + hs));
    const mid = vc.copy(baseN).add(headP).multiplyScalar(0.5).add(va.set(0, 0.052, -0.052).applyQuaternion(whole)).clone();
    m.bendNeck(baseN.add(va.set(0, -0.03, -0.035).applyQuaternion(m.body.quaternion)), mid, headP.clone().add(va.set(0, -0.018, -0.014).applyQuaternion(m.head.quaternion)), g('lump'), 0.05, g('thick'));
    // Wajah.
    const gape = clamp(g('gape'), 0, 1.3);
    m.jaw.rotation.x = 0.06 + 0.95 * Math.max(0, g('beak')) + 0.95 * gape; m.jaw.scale.setScalar(1 + 1.3 * gape);
    m.bill.rotation.x = -0.62 * gape; m.bill.scale.setScalar(1 + 1.1 * gape);
    m.maw.visible = gape > 0.02; m.maw.scale.setScalar(Math.max(0.01, 2.1 * gape));
    m.comb.rotation.x = (-10 + 20 * wob(5, 1.4) + 36 * g('comb')) * DEG; m.wattle.rotation.x = (14 * waddle + 12 * wob(6, 1.6)) * DEG;
    const lid = clamp(g('lid'), 0.16, 1.05), brow = g('brow'), by = g('browY'), blink = this.blink(t);
    for (let i = 0; i < 2; i++) {
      const sd = i ? -1 : 1, close = Math.max(lid, blink);
      m.lids[i].rotation.set(lerp(-1.02, 1.22, close), 0, sd * brow * 0.34);
      m.brows[i].position.y = 0.0325 + 0.012 * by - 0.006 * Math.max(0, -brow); m.brows[i].rotation.z = Math.PI / 2 + sd * brow * 0.62;
      const p = g('pupil');
      m.pupils[i].scale.set(p, 1.12 * p, 0.4);
      m.pupils[i].position.set(clamp(look.x - sd * 0.12, -1, 1) * 0.0085, clamp(look.y, -1, 1) * 0.0085, 0.0118);
    }
    // Sayap dan ekor.
    for (let i = 0; i < 2; i++) {
      const sd = i ? -1 : 1;
      let w = g(i ? 'wr' : 'wl', 0.2);
      for (const f of this.flaps) if (t > f.t0 && t < f.t1) { const k = Math.min(1, (t - f.t0) / 2, (f.t1 - t) / 2); w = lerp(w, f.mid + f.amp * Math.sin(((t - f.t0) / 24) * f.hz * Math.PI * 2), k); }
      w += 0.05 * Math.abs(waddle);
      const fold = g(i ? 'fr' : 'fl', 0.5);
      m.wings[i].rotation.set(-0.3 * Math.min(1, w) * (1 - fold) - 1.1 * fold, -sd * 0.55 * Math.min(1.2, Math.max(0, w)) - sd * 0.7 * fold, sd * Math.max(-0.12, w) * 1.42);
      m.tips[i].rotation.set(0.5 * fold, sd * (0.2 * w - 0.9 * fold), -sd * 0.34 * w);
    }
    m.tail.rotation.set((-14 * g('tail') + 5 * wob(7)) * DEG, waddle * 0.16, 0);
    // Kaki.
    const air = clamp(g('air'), 0, 1) || (this.flying(t) ? 1 : 0), inv = q.setFromAxisAngle(Y, -yaw).clone(), y0 = (this.get('y', t) - this.height(t)) / s;
    for (let i = 0; i < 2; i++) {
      const sd = i ? -1 : 1, hip = va.set(sd * HEN.hip * 0.95, -0.075, -0.012).applyQuaternion(m.body.quaternion).add(m.body.position).clone();
      const foot = new T.Vector3((this.row(t, i * 3) - g('x')) / s, 0, (this.row(t, i * 3 + 1) - g('z')) / s).applyQuaternion(inv);
      foot.y = y0 + this.row(t, i * 3 + 2) / s;
      const kickT = Math.sin((t / 24) * 34 + i * Math.PI);
      const dangle = vb.set(sd * HEN.hip * 1.1, -0.2 + 0.02 * kickT, 0.02 + 0.05 * kickT).applyQuaternion(m.body.quaternion).add(m.body.position);
      foot.lerp(dangle, air);
      const ank = foot.clone().setY(foot.y + 0.014), L1 = 0.066, L2 = 0.1, dir = ank.clone().sub(hip), d = clamp(dir.length(), 0.045, L1 + L2 - 0.001);
      dir.normalize();
      const cos = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), bendV = vc.set(0, 0.2, -1).applyQuaternion(whole).addScaledVector(dir, -vc.dot(dir)).normalize(), knee = hip.clone().addScaledVector(dir, L1 * cos).addScaledVector(bendV, -L1 * Math.sqrt(1 - cos * cos));
      this.bone(m.thighs[i], hip, knee); this.bone(m.shanks[i], knee, hip.clone().addScaledVector(dir, d));
      m.feet[i].position.copy(hip).addScaledVector(dir, d).setY(Math.min(foot.y, hip.y - 0.04));
      if (air > 0.5) m.feet[i].position.copy(dangle);
      m.feet[i].rotation.set((air * 42 + (i ? -1 : 1) * clamp(this.row(t, 8) * (i ? -1 : 1), 0, 60)) * DEG, sd * 0.2, 0);
    }
  }
  private bone(m: T.Mesh, a: T.Vector3, b: T.Vector3) {
    const d = va.subVectors(b, a), len = d.length(), r = m.userData.r as number;
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(Y, d.multiplyScalar(1 / Math.max(1e-5, len)));
    m.scale.set(r, len, r);
  }
  private blink(t: number) {
    const k = Math.floor(t / 46), u = t - k * 46 - ((k * 17 + (this.home.seed ?? 1) * 11) % 30);
    return u > 0 && u < 3 ? 1 : 0;
  }
  private look(t: number, yaw: number, sp?: T.Matrix4) {
    void sp;
    let now = null as null | ((t: number) => T.Vector3), before = null as typeof now, since = -1e9;
    for (const z of this.gazes) { if (z.t > t) break; before = now; now = z.to; since = z.t; }
    const aim = (f: typeof now) => {
      if (!f) return { x: 0, y: 0, turn: 0 };
      const p = f(t), h = this.headAt(t), dx = p.x - h.x, dz = p.z - h.z;
      let a = Math.atan2(dx, dz) - yaw - this.get('hy', t) * DEG;
      a = Math.atan2(Math.sin(a), Math.cos(a)) / DEG;
      return { x: clamp(a / 50, -1, 1), y: clamp((Math.atan2(p.y - h.y, Math.hypot(dx, dz)) / DEG - this.get('hp', t)) / 40, -1, 1), turn: clamp(a, -70, 70) * 0.35 };
    };
    const a = aim(before), b = aim(now), u = smoothstep(0, 2.5, t - since);
    return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), turn: lerp(a.turn, b.turn, u) };
  }
}
