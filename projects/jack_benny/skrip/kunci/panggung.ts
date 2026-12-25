/** Kunci · tempat dan pemain. Semua letak relatif ke tengah kereta kandang: +x ke kuda, +z ke penonton. Waktu dalam frame akting. */
import * as T from 'three';
import { JAIL, wagonSurface } from 'rigmo/assets/jailWagon';
import { Channel } from 'rigmo/sim/acting/curve';
import type { Line } from 'rigmo/sim/acting/dialog';
import type { V3 } from 'rigmo/sim/acting/human';
import { Stage } from 'rigmo/studio/acting/stage';
import LINES from './ucapan.json';

export const F = JAIL.floor;
/** Kunci menggantung di pinggang belakang Walt, di belakang tepi bangku. */
export const KEY: V3 = [2.09, 1.63, 0.14];
/** Peti tempat ayam mengeram, di geladak depan. */
export const NEST: V3 = [1.95, F + 0.74, -0.32];
/** Laju penjual permen, meter per frame akting. */
export const CANDY = 0.1;
export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

export type LineId = keyof typeof LINES;
/** Tengah kereta di Copper Valley: persimpangan Main Street, gereja dan gunung di belakangnya. Satu frame akting = 1,4 frame
 *  film; naikkan untuk film yang lebih tenang. Musik pasarnya sepuluh frame akting per ketukan. */
export const stage = new Stage<LineId>({ id: 'jb_01_kunci', origin: [-1.5, 0, 1.6], pace: 1.4, seed: 1887, elastic: true, lines: LINES as unknown as Record<LineId, Line> });
export const { show, bursts, cue, inSet, origin: ORIGIN } = stage;
export const { say, secs, beat, queue, on, word } = stage.dialog;
export const { prop, wear, onLens, band } = stage.things;
/** Kereta berguncang: `rock(frame, ke depan-belakang, ke samping)`. `world` dan `local` memindahkan titik antara kereta dan dunia. */
export const { rock, world, local, at: onWagon } = stage.platform();

const aboard = { space: onWagon, surface: wagonSurface }, around = { y: 0, surface: wagonSurface };
export const jack = stage.person('jack', { look: 'jb_jack', x: 0.4, y: F, z: 0.42, yaw: 0, scale: 1.04, seed: 1, ...aboard });
export const benny = stage.person('benny', { look: 'jb_benny', x: -0.4, y: F, z: 0.42, yaw: 0, scale: 0.97, seed: 5, ...aboard });
export const walt = stage.person('walt', { look: 'jb_walt', x: 2.93, y: F, z: 0.1, yaw: 90, scale: 1.05, seed: 9, space: onWagon });
export const moe = stage.person('moe', { look: 'moe', x: 6, z: -1.6, yaw: -90, scale: 1.02, seed: 3, ...around });
export const rosa = stage.person('rosa', { look: 'jb_rosa', x: -5, z: -1.7, yaw: 90, scale: 0.95, seed: 4, ...around });
export const billy = stage.person('billy', { look: 'billy', x: -7, z: 3.1, yaw: 90, scale: 0.7, seed: 6, ...around });
export const clara = stage.person('clara', { look: 'clara', x: 40, z: 0, yaw: 90, scale: 0.97, seed: 7, ...around });
export const hank = stage.person('hank', { look: 'hank', x: 40, z: 1, yaw: 90, scale: 1.06, seed: 8, ...around });
export const doc = stage.person('doc', { look: 'doc', x: 40, z: 2, yaw: 90, scale: 1, seed: 11, ...around });
export const hen = stage.hen('hen', { x: NEST[0], y: NEST[1], z: NEST[2], yaw: -90, scale: 1.12, seed: 2, space: onWagon });
export const dusty = stage.horse('dusty', { coat: 'buckskin', x: 4.75, z: 0, yaw: 90 });

/** Ayunan kunci di pinggang Walt, derajat. */
export const swing = new Channel(0);
/** Seberapa kuat kuncinya ditarik ke arah kandang: 0 menggantung, 1 rebah lurus dengan karetnya. */
export const tug = new Channel(0);
const DEG = Math.PI / 180;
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
/** Yang ditatap orang saat melihat kuncinya. */
export const keyPoint = () => v(...KEY).add(v(0, -0.12, 0));
/** Titik di jeruji depan, dan di jeruji ke-i sisi penonton. */
export const front = (z: number, y: number) => v(JAIL.front, F + y, z);
export const nearBar = (i: number, y: number) => v(JAIL.back + (2.7 / 10) * i, F + y, JAIL.side);
