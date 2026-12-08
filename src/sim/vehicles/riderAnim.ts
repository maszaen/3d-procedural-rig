/**
 * riderAnim.ts — Animasi pengemudi kendaraan (naik, duduk mengemudi, turun) di atas rig karakter yang sama dengan naik kuda.
 *
 * Pose dibangun dari `BoardKey` (ruang lokal frame kendaraan → dunia) dengan IK dua tulang (`solveTwoBone`):
 *   panggul + arah hadap + condong badan → sendi turunan (bahu, pinggul) → kaki ke titik pijakan, tangan ke pegangan.
 * Naik memakai `access.board` yang sigap; turun memakai jalur maju khusus `access.exit` (buka pintu dari dalam,
 * memutar badan keluar kabin, menutup pintu dari luar, berjalan maju, dan menuruni tangga menghadap depan).
 */
import * as THREE from 'three';
import { DIM } from '../dims';
import { solveTwoBone } from '../mathx';
import { createWorldPose, rebuildDerivedJoints, copyWorldPose, blendWorldPoses, type WorldPose } from '../worldPose';
import type { BoardKey, VehicleAccess, V3 } from './vehicleModels';

export type RiderState = 'none' | 'approach' | 'boarding' | 'seated' | 'exiting';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _qy = new THREE.Quaternion();
const _qx = new THREE.Quaternion();
const _qf = new THREE.Quaternion();
const _sc = new THREE.Vector3();
const _p = new THREE.Vector3();
const _a = new THREE.Vector3();
const _pole = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);

function smooth(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}
function lerpAngle(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

interface Sample {
  pelvis: V3;
  yaw: number;
  pitch: number;
  head: number;
  hands: [V3 | null, V3 | null];
  handW: [number, number]; // bobot target tangan (0 = tergantung natural)
  feet: [V3, V3];
  door: number;
  sit: number;
}

/** Interpolasi kunci pada waktu t (kaki yang berpindah diangkat melengkung melewati bibir anak tangga). */
export function sampleKeys(keys: BoardKey[], t: number): Sample {
  let k = 0;
  while (k < keys.length - 2 && keys[k + 1].t <= t) k++;
  const A = keys[k];
  const B = keys[Math.min(keys.length - 1, k + 1)];
  const span = Math.max(1e-4, B.t - A.t);
  const rawU = A === B ? 0 : Math.max(0, Math.min(1, (t - A.t) / span));
  const u = smooth(rawU);
  const L = (a: V3, b: V3, w: number): V3 => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
  const feet: [V3, V3] = [L(A.feet[0], B.feet[0], u), L(A.feet[1], B.feet[1], u)];
  for (let i = 0; i < 2; i++) {
    const dy = B.feet[i][1] - A.feet[i][1];
    const moved = Math.hypot(B.feet[i][0] - A.feet[i][0], dy, B.feet[i][2] - A.feet[i][2]);
    if (moved > 0.04) {
      // Saat turun tangga kaki diangkat lebih awal agar tumit bebas dari bibir pijakan atas; saat naik puncak di akhir.
      const phase = dy < -0.08 ? Math.pow(u, 0.74) : dy > 0.08 ? Math.pow(u, 1.18) : u;
      feet[i][1] += Math.sin(Math.PI * phase) * Math.min(0.2, 0.065 + moved * 0.25);
    }
  }
  const hands: [V3 | null, V3 | null] = [null, null];
  const handW: [number, number] = [0, 0];
  for (let i = 0; i < 2; i++) {
    const ha = A.hands[i];
    const hb = B.hands[i];
    if (ha && hb) {
      hands[i] = L(ha, hb, u);
      handW[i] = 1;
    } else if (ha) {
      hands[i] = ha;
      handW[i] = 1 - u;
    } else if (hb) {
      hands[i] = hb;
      handW[i] = u;
    }
  }
  const dA = A.door ?? prevDoor(keys, k);
  const dB = B.door ?? dA;
  return {
    pelvis: L(A.pelvis, B.pelvis, u),
    yaw: lerpAngle(A.yaw, B.yaw, u),
    pitch: (A.pitch ?? 0) + ((B.pitch ?? 0) - (A.pitch ?? 0)) * u,
    head: (A.head ?? 0) + ((B.head ?? 0) - (A.head ?? 0)) * u,
    hands,
    handW,
    feet,
    door: dA + (dB - dA) * u,
    sit: (A.sit ? 1 : 0) + ((B.sit ? 1 : 0) - (A.sit ? 1 : 0)) * u,
  };
}
function prevDoor(keys: BoardKey[], k: number) {
  for (let i = k; i >= 0; i--) if (keys[i].door !== undefined) return keys[i].door!;
  return 0;
}

/** Bangun WorldPose dari sampel (titik lokal frame). `ankleH` ditambahkan ke titik pijakan. */
export function buildPose(frame: THREE.Object3D, s: Sample, out: WorldPose) {
  frame.updateWorldMatrix(true, false);
  _m.copy(frame.matrixWorld);
  _m.decompose(_p, _qf, _sc);
  const toW = (v: V3, o: THREE.Vector3) => o.set(v[0], v[1], v[2]).applyMatrix4(_m);
  toW(s.pelvis, out.pelvis);
  _qy.setFromAxisAngle(Y, s.yaw);
  _qx.setFromAxisAngle(X, s.pitch);
  out.torsoQ.copy(_qf).multiply(_qy).multiply(_qx);
  _q.setFromAxisAngle(X, s.head);
  out.headQ.copy(out.torsoQ).multiply(_q);
  const bodyFwd = new THREE.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw)).applyQuaternion(_qf);
  for (let i = 0; i < 2; i++) {
    toW(s.feet[i], out.ankle[i]);
    out.ankle[i].y += DIM.ankleH;
    out.toe[i].copy(out.ankle[i]).addScaledVector(bodyFwd, DIM.footLen);
    out.elbow[i].copy(out.pelvis).add(_a.set(i === 0 ? 0.25 : -0.25, 0.15, -0.05).applyQuaternion(out.torsoQ));
    out.knee[i].copy(out.pelvis).addScaledVector(bodyFwd, 0.3);
  }
  rebuildDerivedJoints(out);
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? 1 : -1;
    // kaki: lutut ke depan (duduk: depan-atas)
    _pole.copy(bodyFwd).addScaledVector(Y, 0.15 + s.sit * 0.4).normalize();
    const target = _a.copy(out.ankle[i]);
    solveTwoBone(out.hip[i], target, DIM.thigh, DIM.shin, _pole, out.knee[i], out.ankle[i]);
    // lengan: target pegangan dicampur posisi tergantung natural
    const natural = new THREE.Vector3(side * 0.06, DIM.torsoLen - 0.6, 0.06).applyQuaternion(out.torsoQ).add(out.pelvis);
    const h = s.hands[i];
    const hand = h ? toW(h, new THREE.Vector3()).lerp(natural, 1 - s.handW[i]) : natural;
    _pole.set(side * 0.45, -0.55, -0.6).applyQuaternion(out.torsoQ).normalize();
    solveTwoBone(out.shoulder[i], hand, DIM.upperArm, DIM.foreArm, _pole, out.elbow[i], out.hand[i]);
    out.toe[i].copy(out.ankle[i]).addScaledVector(bodyFwd, DIM.footLen);
  }
  rebuildDerivedJoints(out);
  out.groundY = Math.min(out.ankle[0].y, out.ankle[1].y) - DIM.ankleH;
  return out;
}

/** Pengemudi satu kendaraan: state machine naik → duduk → turun (jalur maju terpisah, bukan reverse). */
export class VehicleRider {
  state: RiderState = 'none';
  access: VehicleAccess | null = null;
  vehicleId: string | null = null;
  t = 0;
  prev = createWorldPose();
  cur = createWorldPose();
  private from = createWorldPose();
  private tmp = createWorldPose();
  private blendIn = 0;
  /** input tampilan untuk tangan di setir/joystick */
  steer = 0;
  sticks: [number, number, number, number] = [0, 0, 0, 0];

  get boardDuration() {
    const k = this.access?.board;
    return k && k.length ? k[k.length - 1].t : 0;
  }
  get exitDuration() {
    const k = this.access?.exit;
    return k && k.length ? k[k.length - 1].t : 0;
  }
  get duration() {
    return this.state === 'exiting' ? this.exitDuration : this.boardDuration;
  }
  get seated() {
    return this.state === 'seated';
  }
  get active() {
    return this.state === 'boarding' || this.state === 'seated' || this.state === 'exiting';
  }
  /** Titik awal naik (dunia, di tanah). */
  startPoint(access: VehicleAccess, out: THREE.Vector3) {
    const k0 = access.board[0];
    access.frame.updateWorldMatrix(true, false);
    return out.set(k0.pelvis[0], k0.feet[0][1], k0.pelvis[2]).applyMatrix4(access.frame.matrixWorld);
  }
  startYaw(access: VehicleAccess) {
    access.frame.updateWorldMatrix(true, false);
    access.frame.matrixWorld.decompose(_p, _qf, _sc);
    const f = new THREE.Vector3(Math.sin(access.board[0].yaw), 0, Math.cos(access.board[0].yaw)).applyQuaternion(_qf);
    return Math.atan2(f.x, f.z);
  }
  /** Mulai naik. `fromPose` = pose karakter saat ini (dicampur ke kunci pertama). */
  begin(id: string, access: VehicleAccess, fromPose: WorldPose) {
    this.vehicleId = id;
    this.access = access;
    this.state = 'boarding';
    this.t = 0;
    copyWorldPose(this.from, fromPose);
    copyWorldPose(this.prev, fromPose);
    copyWorldPose(this.cur, fromPose);
    this.blendIn = 0.25;
  }
  /** Langsung duduk (tanpa animasi). */
  seatNow(id: string, access: VehicleAccess) {
    this.vehicleId = id;
    this.access = access;
    this.state = 'seated';
    this.t = this.boardDuration;
    this.blendIn = 0;
    this.pose(this.cur);
    copyWorldPose(this.prev, this.cur);
  }
  beginExit() {
    if (this.state !== 'seated' || !this.access) return;
    copyWorldPose(this.from, this.cur);
    this.state = 'exiting';
    this.t = 0;
    this.blendIn = 0.18;
  }
  /** Maju satu langkah. Mengembalikan 'exited' saat selesai turun. */
  step(dt: number): 'exited' | null {
    if (!this.access || this.state === 'none' || this.state === 'approach') return null;
    copyWorldPose(this.prev, this.cur);
    if (this.state === 'boarding') {
      this.t += dt;
      if (this.t >= this.boardDuration) {
        this.t = this.boardDuration;
        this.state = 'seated';
      }
    } else if (this.state === 'exiting') {
      this.t += dt;
      if (this.t >= this.exitDuration) {
        this.t = this.exitDuration;
        this.pose(this.cur);
        this.applyDoor(0);
        return 'exited';
      }
    }
    this.pose(this.cur);
    if (this.blendIn > 0 && (this.state === 'boarding' || this.state === 'exiting') && this.t < this.blendIn) {
      const u = Math.min(1, this.t / this.blendIn);
      blendWorldPoses(this.from, this.cur, smooth(u), this.tmp);
      copyWorldPose(this.cur, this.tmp);
    }
    return null;
  }
  private applyDoor(v: number) {
    if (this.access) this.access.door.rotation.y = this.access.doorOpen * v;
  }
  /** Pose pada waktu t saat ini (+ tangan di setir/joystick saat duduk). */
  pose(out: WorldPose) {
    const a = this.access!;
    const keys = this.state === 'exiting' ? a.exit : a.board;
    const s = sampleKeys(keys, this.t);
    this.applyDoor(s.door);
    const bDur = this.boardDuration;
    const trackControls = this.state === 'seated' || (this.state === 'boarding' && this.t >= bDur - 0.28);
    if (trackControls && a.wheel) {
      const rot = -this.steer * 2.4;
      a.wheel.pivot.rotation.z = rot;
      a.wheel.pivot.updateWorldMatrix(true, false);
      const inv = new THREE.Matrix4().copy(a.frame.matrixWorld).invert();
      const wBlend = this.state === 'seated' ? 1 : smooth((this.t - (bDur - 0.28)) / 0.28);
      for (let i = 0; i < 2; i++) {
        const ang = (i === 0 ? 0.55 : Math.PI - 0.55) + rot;
        const w = new THREE.Vector3(Math.cos(ang) * a.wheel.r, Math.sin(ang) * a.wheel.r, 0.03)
          .applyMatrix4(a.wheel.pivot.matrixWorld)
          .applyMatrix4(inv);
        s.hands[i] = [w.x, w.y, w.z];
        s.handW[i] = Math.max(s.handW[i], wBlend);
      }
    }
    if (trackControls && a.sticks) {
      const [lx, lz, rx, rz] = this.sticks;
      a.sticks[0].rotation.set(lz * 0.35, 0, -lx * 0.35);
      a.sticks[1].rotation.set(rz * 0.35, 0, -rx * 0.35);
      const inv = new THREE.Matrix4().copy(a.frame.matrixWorld).invert();
      const wBlend = this.state === 'seated' ? 1 : smooth((this.t - (bDur - 0.28)) / 0.28);
      for (let i = 0; i < 2; i++) {
        a.sticks[i].updateWorldMatrix(true, false);
        const w = new THREE.Vector3(0, 0.2, 0).applyMatrix4(a.sticks[i].matrixWorld).applyMatrix4(inv);
        s.hands[i] = [w.x, w.y, w.z];
        s.handW[i] = Math.max(s.handW[i], wBlend);
      }
    }
    return buildPose(a.frame, s, out);
  }
  clear() {
    if (this.access) this.applyDoor(0);
    this.state = 'none';
    this.access = null;
    this.vehicleId = null;
  }
}
