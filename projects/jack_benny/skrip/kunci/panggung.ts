/** Kunci · tempat dan pemain. Semua letak relatif ke tengah kereta kandang: +x ke kuda, +z ke penonton. Waktu dalam frame. */
import * as T from 'three';
import { JAIL } from 'rigmo/assets/jailWagon';
import { Bursts } from 'rigmo/assets/burst';
import { Channel } from 'rigmo/sim/acting/curve';
import { Hen } from 'rigmo/sim/acting/hen';
import { Human, type V3 } from 'rigmo/sim/acting/human';
import { Show } from 'rigmo/sim/acting/show';

/** Tengah kereta di Copper Valley: persimpangan Main Street, gereja dan gunung di belakangnya. */
export const ORIGIN: V3 = [-1.5, 0, 1.6];
export const F = JAIL.floor;
/** Kunci menggantung di pinggang belakang Walt, di belakang tepi bangku. */
export const KEY: V3 = [2.09, 1.63, 0.14];
/** Peti tempat ayam mengeram, di geladak depan. */
export const NEST: V3 = [1.95, F + 0.74, -0.32];
export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const DEG = Math.PI / 180;

// ── Kereta berguncang ──
const tilt = new Channel(0), sway = new Channel(0), lift = new Channel(0);
/** Hentakan ke kereta: `x` ke depan-belakang, `z` ke samping. */
export function rock(t: number, x: number, z = 0) {
  tilt.kick(t, -1.5 * x, 2.7, 9);
  if (z) sway.kick(t, 1.6 * z, 2.9, 8);
  lift.kick(t, 0.03 * Math.max(Math.abs(x), Math.abs(z)), 4.4, 6);
}
const m1 = new T.Matrix4(), m2 = new T.Matrix4();
/** Ruang kereta → dunia. */
export const onWagon = (t: number) => m1.makeTranslation(ORIGIN[0], ORIGIN[1] + lift.at(t), ORIGIN[2])
  .multiply(m2.makeRotationFromEuler(new T.Euler(sway.at(t) * DEG, 0, tilt.at(t) * DEG))).clone();
const still = new T.Matrix4().makeTranslation(...ORIGIN);
export const onGround = () => still;
/** Titik ruang kereta di dunia. */
export const world = (p: T.Vector3 | V3, t: number) => (Array.isArray(p) ? v(...p) : p.clone()).applyMatrix4(onWagon(t));
/** Titik dunia di ruang kereta. */
export const local = (p: T.Vector3, t: number) => p.clone().applyMatrix4(onWagon(t).invert());

export const show = new Show();
export const jack = new Human('jack', { x: 0.4, y: F, z: 0.42, yaw: 0, scale: 1.04, seed: 1, space: onWagon });
export const benny = new Human('benny', { x: -0.4, y: F, z: 0.42, yaw: 0, scale: 0.97, seed: 5, space: onWagon });
export const walt = new Human('walt', { x: 2.93, y: F, z: 0.1, yaw: 90, scale: 1.05, seed: 9, space: onWagon });
export const moe = new Human('moe', { x: 6, y: 0, z: -1.6, yaw: -90, scale: 1.02, seed: 3, space: onGround });
export const rosa = new Human('rosa', { x: -5, y: 0, z: -1.7, yaw: 90, scale: 0.95, seed: 4, space: onGround });
export const billy = new Human('billy', { x: -7, y: 0, z: 3.1, yaw: 90, scale: 0.7, seed: 6, space: onGround });
export const clara = new Human('clara', { x: 40, y: 0, z: 0, yaw: 90, scale: 0.97, seed: 7, space: onGround });
export const hank = new Human('hank', { x: 40, y: 0, z: 1, yaw: 90, scale: 1.06, seed: 8, space: onGround });
export const doc = new Human('doc', { x: 40, y: 0, z: 2, yaw: 90, scale: 1, seed: 11, space: onGround });
export const hen = new Hen('hen', { x: NEST[0], y: NEST[1], z: NEST[2], yaw: -90, scale: 1.12, seed: 2 }, onWagon);
export const people = { jack, benny, walt, moe, rosa, billy, clara, hank, doc };

/** Percikan dan bunyi. `cue` dicatat untuk musik dan efek suara. */
export const bursts = new Bursts(1887);
export interface Cue { t: number; name: string; gain: number; at?: V3 }
export const cues: Cue[] = [];
export function cue(t: number, name: string, gain = 1, at?: T.Vector3 | V3) {
  cues.push({ t, name, gain, at: at instanceof T.Vector3 ? (at.toArray() as V3) : at });
}

/** Ayunan kunci di pinggang Walt, derajat. */
export const swing = new Channel(0);
/** Seberapa kuat kuncinya ditarik ke arah kandang: 0 menggantung, 1 rebah lurus dengan karetnya. */
export const tug = new Channel(0);
/** Titik gantung dan arah kunci di ruang kereta: `turn` mengayun ke samping, `pull` rebah ke kandang (derajat). */
export function keyHang(t: number) {
  const breath = Math.sin((t / 62) * Math.PI * 2), u = tug.at(t);
  return { at: v(KEY[0] - 0.012 * breath - 0.07 * u, KEY[1] + 0.012 * breath + 0.02 * u, KEY[2]), turn: (swing.at(t) + 5 * Math.sin((t / 31) * Math.PI * 2)) * (1 - 0.8 * Math.min(1, Math.max(0, u))), pull: -78 * u };
}
/** Ujung bawah kunci, tempat pengait karet menggigit. Ruang kereta. */
export function keyEnd(t: number, len = 0.17) {
  const k = keyHang(t);
  return v(0, -len, 0).applyEuler(new T.Euler(k.turn * DEG, 0, k.pull * DEG)).add(k.at);
}
/* ───────── Benda ───────── */
export interface Place { p: T.Vector3; e?: V3; q?: T.Quaternion; s?: number | V3 }
/** Benda lepas: letaknya di dunia pada frame `t`, atau null = tidak terlihat. */
export const props: Array<{ make: () => T.Object3D; at: (t: number) => Place | null }> = [];
export const prop = (make: () => T.Object3D, at: (t: number) => Place | null) => props.push({ make, at });
/** Benda yang menempel di kepala tokoh (ruang kepala, meter sebelum skala). */
export const worn: Array<{ who: keyof typeof people; make: () => T.Object3D; at: (t: number) => Place | null }> = [];
export const wear = (who: keyof typeof people, make: () => T.Object3D, at: (t: number) => Place | null) => worn.push({ who, make, at });
/** Benda yang menempel di lensa: ruang kamera, x kanan, y atas, z = minus jarak. */
export const lens: Array<{ make: () => T.Object3D; at: (t: number) => Place | null }> = [];
export const onLens = (make: () => T.Object3D, at: (t: number) => Place | null) => lens.push({ make, at });
/** Karet di antara dua titik dunia. `sag` = melendut (m), `wave` = bergelombang (m). */
export interface Rope { t0: number; t1: number; a: (t: number) => T.Vector3; b: (t: number) => T.Vector3; sag?: (t: number) => number; wave?: (t: number) => number; r?: number }
export const ropes: Rope[] = [];
/** Lintasan lempar dari p0 ke p1, puncaknya `h` meter di atas garis lurus. */
export const arc = (p0: T.Vector3, p1: T.Vector3, t0: number, t1: number, h: number) => (t: number) => {
  const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  return p0.clone().lerp(p1, u).add(v(0, h * 4 * u * (1 - u), 0));
};

export const front = (z: number, y: number) => v(JAIL.front, F + y, z);
export const nearBar = (i: number, y: number) => v(JAIL.back + (2.7 / 10) * i, F + y, JAIL.side);
