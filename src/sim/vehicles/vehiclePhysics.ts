/**
 * vehiclePhysics.ts — Physics kendaraan (tanpa library): rigid body 6-DOF + suspensi raycast.
 *
 *  • WheeledPhysics: pegas-peredam per roda, gaya ban (slip lateral kurva "magic formula" ringkas + gaya dorong/rem
 *    longitudinal) dibatasi LINGKARAN GESEK μ·Fz, mesin dengan kurva torsi + batas daya, torque converter, gigi otomatis,
 *    rem kaki, rem tangan (roda belakang terkunci), hambatan gelinding & angin. Model longitudinal "rolling-constraint"
 *    (gaya yang dibutuhkan agar roda menggelinding, dibatasi gesekan) → stabil pada dt 1/240 untuk massa 2–70 ton.
 *  • TrackedPhysics: kontak per roller (suspensi kaku), sabuk kiri/kanan digerakkan hidrostatik (laju menuju target
 *    dengan percepatan terbatas). Gaya longitudinal menyeret titik kontak menuju kecepatan sabuk, gaya lateral menahan
 *    geser samping (μ lateral lebih kecil → bisa belok di tempat / counter-rotate seperti alat sungguhan).
 *  • Tabrakan: titik-titik lambung (hull) vs tanah (pegas penalti) + collider statis box/silinder (bangunan, tangki).
 * Sumbu lokal: +z depan, +y atas, +x kiri→? (x positif = kanan kendaraan bila heading 0 menghadap +z: kanan = −x dunia).
 * Konvensi heading proyek: maju = (sin h, cos h).
 */
import * as THREE from 'three';

export interface GroundQuery {
  heightAt(x: number, z: number): number;
}
export type StaticCollider =
  | { kind: 'box'; cx: number; cz: number; hx: number; hz: number; yaw: number; y0: number; y1: number }
  | { kind: 'cyl'; cx: number; cz: number; r: number; y0: number; y1: number };

const G = 9.81;
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q = new THREE.Quaternion();

/* ═══════════════════════ Rigid body ═══════════════════════ */
export class RigidBody {
  pos = new THREE.Vector3();
  quat = new THREE.Quaternion();
  vel = new THREE.Vector3();
  angVel = new THREE.Vector3();
  force = new THREE.Vector3();
  torque = new THREE.Vector3();
  /** posisi titik berat relatif titik asal model (lokal) */
  com = new THREE.Vector3();
  invInertia = new THREE.Vector3();
  constructor(
    public mass: number,
    inertia: [number, number, number]
  ) {
    this.setInertia(inertia);
  }
  setInertia(i: [number, number, number]) {
    this.invInertia.set(1 / i[0], 1 / i[1], 1 / i[2]);
  }
  /** Inersia kotak padat lebar×tinggi×panjang. */
  static boxInertia(m: number, w: number, h: number, l: number): [number, number, number] {
    return [(m * (h * h + l * l)) / 12, (m * (w * w + l * l)) / 12, (m * (w * w + h * h)) / 12];
  }
  toWorld(local: THREE.Vector3, out: THREE.Vector3) {
    return out.copy(local).applyQuaternion(this.quat).add(this.pos);
  }
  dirToWorld(local: THREE.Vector3, out: THREE.Vector3) {
    return out.copy(local).applyQuaternion(this.quat);
  }
  /** Titik berat dunia. */
  comWorld(out: THREE.Vector3) {
    return this.toWorld(this.com, out);
  }
  pointVelocity(p: THREE.Vector3, out: THREE.Vector3) {
    this.comWorld(_v3);
    _v2.subVectors(p, _v3);
    return out.crossVectors(this.angVel, _v2).add(this.vel);
  }
  applyForceAt(f: THREE.Vector3, p: THREE.Vector3) {
    this.force.add(f);
    this.comWorld(_v3);
    _v2.subVectors(p, _v3);
    this.torque.add(_v1.crossVectors(_v2, f));
  }
  integrate(dt: number) {
    // translasi (pos = titik asal model; titik berat ikut bergerak bersama)
    this.vel.addScaledVector(this.force, dt / this.mass);
    // rotasi di ruang lokal (inersia diagonal): α = I⁻¹(τ − ω×Iω)
    _q.copy(this.quat).invert();
    const wl = _v1.copy(this.angVel).applyQuaternion(_q);
    const tl = _v2.copy(this.torque).applyQuaternion(_q);
    const Ix = 1 / this.invInertia.x;
    const Iy = 1 / this.invInertia.y;
    const Iz = 1 / this.invInertia.z;
    const gx = wl.y * (Iz * wl.z) - wl.z * (Iy * wl.y);
    const gy = wl.z * (Ix * wl.x) - wl.x * (Iz * wl.z);
    const gz = wl.x * (Iy * wl.y) - wl.y * (Ix * wl.x);
    wl.x += (tl.x - gx) * this.invInertia.x * dt;
    wl.y += (tl.y - gy) * this.invInertia.y * dt;
    wl.z += (tl.z - gz) * this.invInertia.z * dt;
    this.angVel.copy(wl.applyQuaternion(this.quat));
    // posisi: titik berat bergerak lurus, lalu rotasi di sekitar titik berat
    const comW = this.comWorld(_v3);
    comW.addScaledVector(this.vel, dt);
    const w = this.angVel;
    const ang = w.length() * dt;
    if (ang > 1e-9) {
      _q.setFromAxisAngle(_v2.copy(w).normalize(), ang);
      this.quat.premultiply(_q).normalize();
    }
    // pos = comW − R·com
    this.pos.copy(comW).sub(_v2.copy(this.com).applyQuaternion(this.quat));
    this.force.set(0, 0, 0);
    this.torque.set(0, 0, 0);
  }
  /** Heading (yaw) mengikuti konvensi proyek. */
  heading() {
    const f = this.dirToWorld(_v1.set(0, 0, 1), _v2);
    return Math.atan2(f.x, f.z);
  }
}

/* ═══════════════════════ Bantu: normal tanah & collider ═══════════════════════ */
export function groundNormal(g: GroundQuery, x: number, z: number, out: THREE.Vector3, e = 0.35) {
  const hx = g.heightAt(x + e, z) - g.heightAt(x - e, z);
  const hz = g.heightAt(x, z + e) - g.heightAt(x, z - e);
  return out.set(-hx, 2 * e, -hz).normalize();
}
/** Penetrasi titik ke collider statis → vektor dorong keluar (xz) atau null. */
function colliderPush(c: StaticCollider, p: THREE.Vector3, out: THREE.Vector3): number {
  if (p.y < c.y0 || p.y > c.y1) return 0;
  if (c.kind === 'cyl') {
    const dx = p.x - c.cx;
    const dz = p.z - c.cz;
    const d = Math.hypot(dx, dz);
    if (d >= c.r || d < 1e-6) return 0;
    out.set(dx / d, 0, dz / d);
    return c.r - d;
  }
  const cs = Math.cos(c.yaw);
  const sn = Math.sin(c.yaw);
  const dx = p.x - c.cx;
  const dz = p.z - c.cz;
  const lx = dx * cs - dz * sn;
  const lz = dx * sn + dz * cs;
  const px = c.hx - Math.abs(lx);
  const pz = c.hz - Math.abs(lz);
  if (px <= 0 || pz <= 0) return 0;
  if (px < pz) {
    const sx = Math.sign(lx) || 1;
    out.set(sx * cs, 0, -sx * sn);
    return px;
  }
  const sz = Math.sign(lz) || 1;
  out.set(sz * sn, 0, sz * cs);
  return pz;
}

/** Titik lambung: kontak tanah (penalti) + collider statis. Dipakai kedua jenis kendaraan. */
function hullContacts(body: RigidBody, hull: THREE.Vector3[], ground: GroundQuery, colliders: StaticCollider[], kG: number, cG: number, mu: number) {
  const pw = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const n = new THREE.Vector3();
  const f = new THREE.Vector3();
  let hits = 0;
  for (const lp of hull) {
    body.toWorld(lp, pw);
    const gy = ground.heightAt(pw.x, pw.z);
    const pen = gy - pw.y;
    if (pen > 0) {
      groundNormal(ground, pw.x, pw.z, n);
      body.pointVelocity(pw, pv);
      const vn = pv.dot(n);
      const fn = Math.max(0, kG * Math.min(pen, 0.6) - cG * vn);
      f.copy(n).multiplyScalar(fn);
      // gesek seret lambung
      const vt = pv.addScaledVector(n, -vn);
      const vtl = vt.length();
      if (vtl > 1e-3) f.addScaledVector(vt, (-Math.min(mu * fn, (cG * vtl) * 0.5)) / vtl);
      body.applyForceAt(f, pw);
      hits++;
    }
    for (const c of colliders) {
      const d = colliderPush(c, pw, n);
      if (d <= 0) continue;
      body.pointVelocity(pw, pv);
      const vn = pv.dot(n);
      const fn = Math.max(0, kG * 2 * Math.min(d, 0.8) - cG * 1.5 * vn);
      f.copy(n).multiplyScalar(fn);
      const vt = pv.addScaledVector(n, -vn);
      vt.y = 0;
      const vtl = vt.length();
      if (vtl > 1e-3) f.addScaledVector(vt, (-0.4 * fn) / vtl);
      body.applyForceAt(f, pw);
      hits++;
    }
  }
  return hits;
}

/* ═══════════════════════ Kendaraan beroda ═══════════════════════ */
export interface WheelSpec {
  /** titik pasang suspensi (lokal). Pusat roda = titik ini − up·panjang suspensi (0..travel). */
  pos: [number, number, number];
  radius: number;
  width: number;
  steer: number; // 1 = roda kemudi depan, 0 = tidak
  drive: boolean;
  handbrake: boolean;
}
export interface WheeledSpec {
  name: string;
  mass: number;
  dims: [number, number, number]; // lebar, tinggi, panjang (untuk inersia)
  com: [number, number, number];
  wheels: WheelSpec[];
  /** panjang suspensi (jarak bebas di bawah titik pasang) */
  travel: number;
  /** frekuensi alami suspensi (Hz) & rasio redaman → k, c dihitung dari beban statis */
  suspHz: number;
  damping: number;
  engine: { maxTorque: number; maxPower: number; idleRpm: number; peakTorqueRpm: number; redline: number };
  gears: number[];
  reverse: number;
  finalDrive: number;
  efficiency: number;
  /** batas atas kecepatan (governor/limiter) m/s */
  topSpeed: number;
  brakeTorque: number;
  steerMax: number;
  /** pengurangan sudut kemudi pada kecepatan tinggi (0..1) */
  steerSpeedFactor: number;
  mu: number;
  rollingRes: number;
  cdA: number;
  hull: Array<[number, number, number]>;
  /** muatan tambahan (kg) di titik lokal (mis. bak truk) */
  payloadAt?: [number, number, number];
  /** kekakuan anti-roll bar relatif pegas roda (0 = tanpa) — pasangan roda kiri/kanan dengan z sama */
  antiRoll?: number;
}
export interface DriveInput {
  throttle: number; // 0..1
  brake: number; // 0..1 (S: rem saat maju; mundur saat diam)
  steer: number; // -1 kiri .. 1 kanan
  handbrake: boolean;
  /** parkir: semua roda direm penuh, tanpa ganti gigi (kendaraan tanpa pengemudi aktif) */
  park?: boolean;
}
export interface WheelState {
  compression: number;
  prevLen: number;
  contact: boolean;
  load: number;
  spin: number; // sudut putar visual
  omega: number;
  steerAngle: number;
  slip: number; // 0..1 (untuk debu/decit)
  world: THREE.Vector3; // pusat roda dunia
}

export class WheeledPhysics {
  body: RigidBody;
  ws: WheelState[];
  gear = 1; // −1 mundur, 0 netral, 1.. maju
  rpm = 0;
  steer = 0;
  shiftTimer = 0;
  payload = 0;
  speed = 0; // m/s maju (bertanda)
  asleep = false;
  private sleepT = 0;
  private k: number;
  private c: number;
  private hull: THREE.Vector3[];
  private baseMass: number;
  /** indeks roda pasangan (gandar sama) untuk anti-roll bar */
  private mate: number[];

  constructor(
    public spec: WheeledSpec,
    x: number,
    z: number,
    heading: number,
    ground: GroundQuery
  ) {
    this.baseMass = spec.mass;
    this.body = new RigidBody(spec.mass, RigidBody.boxInertia(spec.mass, ...spec.dims));
    this.body.com.set(...spec.com);
    this.ws = spec.wheels.map(() => ({ compression: 0, prevLen: spec.travel, contact: false, load: 0, spin: 0, omega: 0, steerAngle: 0, slip: 0, world: new THREE.Vector3() }));
    const corner = spec.mass / spec.wheels.length;
    const w = 2 * Math.PI * spec.suspHz;
    this.k = corner * w * w;
    this.c = 2 * spec.damping * Math.sqrt(this.k * corner);
    this.hull = spec.hull.map((h) => new THREE.Vector3(...h));
    this.mate = spec.wheels.map((w, i) => spec.wheels.findIndex((o, j) => j !== i && Math.abs(o.pos[2] - w.pos[2]) < 0.05 && Math.sign(o.pos[0]) !== Math.sign(w.pos[0])));
    this.place(x, z, heading, ground);
  }

  /** Letakkan di tanah (suspensi pada titik seimbang statis). */
  place(x: number, z: number, heading: number, ground: GroundQuery) {
    const b = this.body;
    b.quat.setFromAxisAngle(_v1.set(0, 1, 0), heading);
    const sag = (this.body.mass * G) / this.spec.wheels.length / this.k;
    const wy = this.spec.wheels[0].pos[1];
    const r = this.spec.wheels[0].radius;
    // tanah tertinggi di bawah semua roda → tidak ada roda yang terbenam saat muncul
    let gMax = ground.heightAt(x, z);
    for (const w of this.spec.wheels) {
      const wx = x + w.pos[0] * Math.cos(heading) + w.pos[2] * Math.sin(heading);
      const wz = z - w.pos[0] * Math.sin(heading) + w.pos[2] * Math.cos(heading);
      gMax = Math.max(gMax, ground.heightAt(wx, wz));
    }
    b.pos.set(x, gMax + r - wy + (this.spec.travel - sag), z);
    b.vel.set(0, 0, 0);
    b.angVel.set(0, 0, 0);
    this.ws.forEach((w) => (w.prevLen = this.spec.travel - sag));
    this.asleep = false;
  }

  setPayload(kg: number) {
    this.payload = kg;
    const m = this.baseMass + kg;
    this.body.mass = m;
    this.body.setInertia(RigidBody.boxInertia(m, ...this.spec.dims));
    const pa = this.spec.payloadAt ?? [0, this.spec.com[1], 0];
    const t = kg / m;
    this.body.com.set(lerp(this.spec.com[0], pa[0], t), lerp(this.spec.com[1], pa[1], t), lerp(this.spec.com[2], pa[2], t));
    // pegas lebih keras saat bermuatan (suspensi hidropneumatik menyesuaikan)
    const corner = m / this.spec.wheels.length;
    const w = 2 * Math.PI * this.spec.suspHz;
    this.k = corner * w * w;
    this.c = 2 * this.spec.damping * Math.sqrt(this.k * corner);
    this.asleep = false;
  }

  /** Torsi mesin (Nm) pada rpm, dibatasi daya maksimum. */
  private engineTorque(rpm: number) {
    const e = this.spec.engine;
    const r = Math.max(e.idleRpm, rpm);
    const curve = r < e.peakTorqueRpm ? 0.72 + 0.28 * ((r - e.idleRpm) / Math.max(1, e.peakTorqueRpm - e.idleRpm)) : 1 - 0.35 * ((r - e.peakTorqueRpm) / Math.max(1, e.redline - e.peakTorqueRpm));
    const powerCap = e.maxPower / ((r * 2 * Math.PI) / 60);
    return Math.min(e.maxTorque * Math.max(0.2, curve), powerCap);
  }

  step(dt: number, input: DriveInput, ground: GroundQuery, colliders: StaticCollider[]) {
    const S = this.spec;
    const b = this.body;
    const idle = (input.throttle < 0.01 && input.brake < 0.01 && Math.abs(input.steer) < 0.01) || !!input.park;
    if (this.asleep && idle) return;
    this.asleep = false;

    const fwd = b.dirToWorld(_v1.set(0, 0, 1), new THREE.Vector3());
    const up = b.dirToWorld(_v1.set(0, 1, 0), new THREE.Vector3());
    this.speed = b.vel.dot(fwd);

    // ── kemudi (laju terbatas, berkurang pada kecepatan tinggi)
    const sMax = S.steerMax * (1 - S.steerSpeedFactor * Math.min(1, Math.abs(this.speed) / 25));
    const want = input.steer * sMax;
    const rate = 1.6 * dt;
    this.steer += Math.max(-rate, Math.min(rate, want - this.steer));

    // ── gigi & arah (S saat hampir diam = mundur)
    let throttle = input.throttle;
    let brake = input.brake;
    if (input.park) {
      throttle = 0;
      brake = 1;
    } else if (this.gear >= 0) {
      if (input.brake > 0.1 && input.throttle < 0.05 && Math.abs(this.speed) < 0.6) this.gear = -1;
    } else {
      // dalam gigi mundur: S = gas mundur, W = rem
      if (input.throttle > 0.1 && Math.abs(this.speed) < 0.6) this.gear = 1;
      throttle = input.brake;
      brake = input.throttle;
    }
    if (this.gear === 0) this.gear = 1;

    // ── rpm dari roda penggerak
    let driveW = 0;
    let nDrive = 0;
    S.wheels.forEach((w, i) => {
      if (w.drive && this.ws[i].contact) {
        driveW += Math.abs(this.ws[i].omega);
        nDrive++;
      }
    });
    const ratio = this.gear < 0 ? S.reverse : S.gears[this.gear - 1];
    const wheelRpm = nDrive ? ((driveW / nDrive) * 60) / (2 * Math.PI) : 0;
    const coupled = wheelRpm * ratio * S.finalDrive;
    // torque converter: saat putaran rendah mesin "slip" ke rpm stall, torsi berlipat
    const stall = S.engine.idleRpm + (S.engine.peakTorqueRpm - S.engine.idleRpm) * 0.75 * throttle;
    const engRpm = Math.max(coupled, S.engine.idleRpm + (stall - S.engine.idleRpm) * (coupled < stall ? 1 : 0));
    this.rpm += (engRpm - this.rpm) * Math.min(1, dt * 8);
    const tcMul = coupled < stall ? 1 + 1.1 * (1 - coupled / Math.max(1, stall)) : 1;
    // gigi otomatis
    this.shiftTimer = Math.max(0, this.shiftTimer - dt);
    if (this.gear > 0 && this.shiftTimer <= 0) {
      if (coupled > S.engine.redline * 0.9 && this.gear < S.gears.length) {
        this.gear++;
        this.shiftTimer = 0.45;
      } else if (this.gear > 1) {
        const lowerRpm = (coupled * S.gears[this.gear - 2]) / S.gears[this.gear - 1];
        if (lowerRpm < S.engine.redline * 0.62) {
          this.gear--;
          this.shiftTimer = 0.35;
        }
      }
    }
    const shifting = this.shiftTimer > 0.2;
    const limiter = Math.abs(this.speed) > S.topSpeed * (this.gear < 0 ? 0.25 : 1) ? 0 : 1;
    const engT = this.engineTorque(this.rpm) * throttle * tcMul * limiter * (shifting ? 0.15 : 1);
    const wheelT = (engT * ratio * S.finalDrive * S.efficiency) * (this.gear < 0 ? -1 : 1);

    // ── tiap roda
    const corner = b.mass / S.wheels.length;
    const mount = new THREE.Vector3();
    const n = new THREE.Vector3();
    const wf = new THREE.Vector3();
    const side = new THREE.Vector3();
    const cp = new THREE.Vector3();
    const v = new THREE.Vector3();
    const F = new THREE.Vector3();
    let anyContact = false;
    S.wheels.forEach((w, i) => {
      const st = this.ws[i];
      b.toWorld(_v2.set(w.pos[0], w.pos[1], w.pos[2]), mount);
      // panjang suspensi: jarak sepanjang −up sampai roda menyentuh tanah
      const gy = ground.heightAt(mount.x, mount.z);
      const downY = Math.max(0.2, up.y);
      const len = (mount.y - (gy + w.radius)) / downY;
      st.steerAngle = this.steer * w.steer;
      const lenC = Math.min(S.travel, len);
      st.world.copy(mount).addScaledVector(up, -lenC);
      if (len >= S.travel) {
        st.contact = false;
        st.load = 0;
        st.compression = 0;
        st.prevLen = S.travel;
        st.omega *= 0.995;
        st.spin += st.omega * dt;
        return;
      }
      st.contact = true;
      anyContact = true;
      const comp = S.travel - len;
      const compVel = (st.prevLen - len) / dt;
      st.prevLen = len;
      st.compression = comp;
      // bump stop: jauh lebih keras bila suspensi habis
      const bump = len < 0 ? Math.min(-len, 0.15) * this.k * 8 : 0;
        // anti-roll bar: beda kompresi kiri/kanan satu gandar → beban dipindah (mengurangi oleng)
      const mate = this.mate[i];
      const ar = mate >= 0 && S.antiRoll ? S.antiRoll * this.k * (comp - (this.ws[mate].contact ? this.ws[mate].compression : 0)) : 0;
      const fs = Math.max(0, this.k * comp + this.c * compVel + bump + ar);
      st.load = fs;
      cp.set(mount.x, gy, mount.z);
      groundNormal(ground, cp.x, cp.z, n);
      // arah roda
      const ca = Math.cos(st.steerAngle);
      const sa = Math.sin(st.steerAngle);
      b.dirToWorld(_v2.set(-sa, 0, ca), wf); // kemudi + = kanan (yaw ke −) — lihat tanda sa
      wf.addScaledVector(n, -wf.dot(n)).normalize();
      side.crossVectors(n, wf).normalize(); // kiri kendaraan
      b.pointVelocity(cp, v);
      const vLong = v.dot(wf);
      const vLat = v.dot(side);
      const D = S.mu * fs;
      // longitudinal: dorong + rem + gelinding
      let fx = 0;
      if (w.drive && nDrive > 0) fx += wheelT / nDrive / w.radius;
      const locked = (input.handbrake && w.handbrake) || !!input.park;
      const brakeF = brake * S.brakeTorque / w.radius;
      const stopF = (corner * Math.abs(vLong)) / dt;
      if (locked) fx = -Math.sign(vLong) * Math.min(D * 0.85, stopF);
      else if (brake > 0) fx += -Math.sign(vLong) * Math.min(brakeF, stopF);
      fx += -Math.sign(vLong) * Math.min(S.rollingRes * fs, stopF * 0.5);
      // diam tanpa gas → tahan (parking/hill-hold)
      if (throttle < 0.01 && Math.abs(vLong) < 0.25) fx = -Math.max(-D, Math.min(D, (corner * vLong) / dt));
      // lateral: kurva slip pada kecepatan, gesek statis pada kecepatan rendah
      const alpha = Math.atan2(vLat, Math.max(0.5, Math.abs(vLong)));
      const fyHi = -D * Math.sin(1.35 * Math.atan(9 * alpha));
      const fyLo = -Math.max(-D, Math.min(D, (corner * vLat) / dt * 0.6));
      const blend = Math.min(1, Math.max(0, (Math.abs(vLong) - 1) / 3));
      let fy = fyLo + (fyHi - fyLo) * blend;
      if (locked) fy *= 0.45;
      // lingkaran gesek
      const mag = Math.hypot(fx, fy);
      st.slip = 0;
      if (mag > D && mag > 1e-6) {
        st.slip = Math.min(1, (mag - D) / Math.max(1, D));
        fx *= D / mag;
        fy *= D / mag;
      }
      F.copy(up).multiplyScalar(fs).addScaledVector(wf, fx).addScaledVector(side, fy);
      b.applyForceAt(F, cp);
      // putaran roda visual (selip roda saat gas melebihi traksi)
      const spinFree = w.drive && throttle > 0.2 && st.slip > 0.05 ? Math.sign(wheelT || 1) * st.slip * 6 : 0;
      st.omega = locked ? 0 : vLong / w.radius + spinFree;
      st.spin += st.omega * dt;
    });

    // gravitasi + angin
    b.force.y -= b.mass * G;
    const sp = b.vel.length();
    if (sp > 0.1) b.force.addScaledVector(b.vel, -0.5 * 1.2 * S.cdA * sp);
    hullContacts(b, this.hull, ground, colliders, b.mass * 60, b.mass * 9, 0.5);
    b.integrate(dt);

    // tidur saat parkir stabil
    if (idle && anyContact && b.vel.lengthSq() < 0.0025 && b.angVel.lengthSq() < 0.0025) {
      this.sleepT += dt;
      if (this.sleepT > 1.2) {
        this.asleep = true;
        b.vel.set(0, 0, 0);
        b.angVel.set(0, 0, 0);
      }
    } else this.sleepT = 0;
  }
}

/* ═══════════════════════ Kendaraan rantai ═══════════════════════ */
export interface TrackedSpec {
  name: string;
  mass: number;
  dims: [number, number, number];
  com: [number, number, number];
  gauge: number; // jarak pusat rantai kiri-kanan
  contactLen: number; // panjang rantai menapak
  rollers: number; // per sisi
  rollerY: number; // y lokal titik pasang roller
  travel: number;
  suspHz: number;
  damping: number;
  maxSpeed: number; // m/s
  accel: number; // m/s² laju perubahan kecepatan sabuk
  muLong: number;
  muLat: number;
  hull: Array<[number, number, number]>;
}
export interface TrackInput {
  throttle: number; // −1..1
  steer: number; // −1..1 (kanan +)
}
export class TrackedPhysics {
  body: RigidBody;
  beltL = 0;
  beltR = 0;
  distL = 0; // akumulasi jarak sabuk (untuk tekstur & roda)
  distR = 0;
  speed = 0;
  asleep = false;
  contacts: Array<{ world: THREE.Vector3; load: number; side: -1 | 1 }> = [];
  /** gaya tambahan dari lengan (excavator) — diisi setiap step oleh pemilik */
  extra: Array<{ f: THREE.Vector3; p: THREE.Vector3 }> = [];
  private k: number;
  private c: number;
  private prevLen: number[];
  private pts: THREE.Vector3[];
  private hull: THREE.Vector3[];
  private sleepT = 0;
  constructor(
    public spec: TrackedSpec,
    x: number,
    z: number,
    heading: number,
    ground: GroundQuery
  ) {
    this.body = new RigidBody(spec.mass, RigidBody.boxInertia(spec.mass, ...spec.dims));
    this.body.com.set(...spec.com);
    this.pts = [];
    for (const sd of [-1, 1] as const)
      for (let i = 0; i < spec.rollers; i++) {
        const u = spec.rollers === 1 ? 0 : i / (spec.rollers - 1) - 0.5;
        // sd −1 = rantai KIRI (+x lokal), +1 = KANAN (−x lokal)
        this.pts.push(new THREE.Vector3((-sd * spec.gauge) / 2, spec.rollerY, u * spec.contactLen));
        this.contacts.push({ world: new THREE.Vector3(), load: 0, side: sd });
      }
    const nC = this.pts.length;
    const corner = spec.mass / nC;
    const w = 2 * Math.PI * spec.suspHz;
    this.k = corner * w * w;
    this.c = 2 * spec.damping * Math.sqrt(this.k * corner);
    this.prevLen = this.pts.map(() => spec.travel);
    this.hull = spec.hull.map((h) => new THREE.Vector3(...h));
    this.place(x, z, heading, ground);
  }
  place(x: number, z: number, heading: number, ground: GroundQuery) {
    const b = this.body;
    b.quat.setFromAxisAngle(_v1.set(0, 1, 0), heading);
    const sag = (this.spec.mass * G) / this.pts.length / this.k;
    let gMax = ground.heightAt(x, z);
    for (const p of this.pts) {
      const px = x + p.x * Math.cos(heading) + p.z * Math.sin(heading);
      const pz = z - p.x * Math.sin(heading) + p.z * Math.cos(heading);
      gMax = Math.max(gMax, ground.heightAt(px, pz));
    }
    b.pos.set(x, gMax - (this.spec.rollerY - this.spec.travel + sag), z);
    b.vel.set(0, 0, 0);
    b.angVel.set(0, 0, 0);
    this.prevLen = this.pts.map(() => this.spec.travel - sag);
    this.asleep = false;
  }
  step(dt: number, input: TrackInput, ground: GroundQuery, colliders: StaticCollider[]) {
    const S = this.spec;
    const b = this.body;
    const idle = Math.abs(input.throttle) < 0.01 && Math.abs(input.steer) < 0.01 && this.extra.length === 0;
    if (this.asleep && idle && Math.abs(this.beltL) + Math.abs(this.beltR) < 1e-3) return;
    this.asleep = false;
    // target kecepatan sabuk (hidrostatik): maju ± belok; tanpa gas & ada belok = putar di tempat
    let tl = input.throttle * S.maxSpeed;
    let tr = tl;
    // putar di tempat ±22°/s, belok sambil jalan lebih landai (seperti alat 70 t sungguhan)
    const turn = input.steer * S.maxSpeed * (Math.abs(input.throttle) > 0.05 ? 0.3 : 0.4);
    tl += turn;
    tr -= turn;
    const lim = S.maxSpeed;
    tl = Math.max(-lim, Math.min(lim, tl));
    tr = Math.max(-lim, Math.min(lim, tr));
    const a = S.accel * dt;
    this.beltL += Math.max(-a, Math.min(a, tl - this.beltL));
    this.beltR += Math.max(-a, Math.min(a, tr - this.beltR));

    const up = b.dirToWorld(_v1.set(0, 1, 0), new THREE.Vector3());
    const fwd = b.dirToWorld(_v1.set(0, 0, 1), new THREE.Vector3());
    this.speed = b.vel.dot(fwd);
    const nC = this.pts.length;
    const share = b.mass / nC;
    const pw = new THREE.Vector3();
    const n = new THREE.Vector3();
    const tf = new THREE.Vector3();
    const side = new THREE.Vector3();
    const v = new THREE.Vector3();
    const F = new THREE.Vector3();
    const cp = new THREE.Vector3();
    let anyContact = false;
    this.pts.forEach((lp, i) => {
      const ct = this.contacts[i];
      b.toWorld(lp, pw);
      const gy = ground.heightAt(pw.x, pw.z);
      const len = (pw.y - gy) / Math.max(0.2, up.y);
      ct.world.copy(pw).addScaledVector(up, -Math.min(S.travel, len));
      if (len >= S.travel) {
        ct.load = 0;
        this.prevLen[i] = S.travel;
        return;
      }
      anyContact = true;
      const comp = S.travel - len;
      const cv = (this.prevLen[i] - len) / dt;
      this.prevLen[i] = len;
      const bump = len < 0 ? Math.min(-len, 0.15) * this.k * 8 : 0;
      const fs = Math.max(0, this.k * comp + this.c * cv + bump);
      ct.load = fs;
      cp.set(pw.x, gy, pw.z);
      groundNormal(ground, cp.x, cp.z, n);
      tf.copy(fwd).addScaledVector(n, -fwd.dot(n)).normalize();
      side.crossVectors(n, tf).normalize();
      b.pointVelocity(cp, v);
      const vLong = v.dot(tf);
      const vLat = v.dot(side);
      const belt = ct.side < 0 ? this.beltL : this.beltR;
      // grouser mencengkeram: titik kontak diseret menuju kecepatan sabuk
      const fxW = (share * (belt - vLong)) / dt * 0.35;
      const fx = Math.max(-S.muLong * fs, Math.min(S.muLong * fs, fxW));
      const fyW = (-share * vLat) / dt * 0.35;
      const fy = Math.max(-S.muLat * fs, Math.min(S.muLat * fs, fyW));
      F.copy(up).multiplyScalar(fs).addScaledVector(tf, fx).addScaledVector(side, fy);
      b.applyForceAt(F, cp);
    });
    for (const e of this.extra) b.applyForceAt(e.f, e.p);
    b.force.y -= b.mass * G;
    hullContacts(b, this.hull, ground, colliders, b.mass * 60, b.mass * 9, 0.6);
    b.integrate(dt);
    this.distL += this.beltL * dt;
    this.distR += this.beltR * dt;
    if (idle && anyContact && b.vel.lengthSq() < 0.0016 && b.angVel.lengthSq() < 0.0016 && Math.abs(this.beltL) + Math.abs(this.beltR) < 1e-3) {
      this.sleepT += dt;
      if (this.sleepT > 1.0) {
        this.asleep = true;
        b.vel.set(0, 0, 0);
        b.angVel.set(0, 0, 0);
      }
    } else this.sleepT = 0;
  }
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
