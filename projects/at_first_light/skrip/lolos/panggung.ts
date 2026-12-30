/**
 * Lolos · panggung: tempat, pemain, dan benda yang mereka pegang. Letaknya sama dengan scene 1: titik nol di tepi Jembatan Redrock,
 * +z ke arah air terjun (sisi Jack), +x ke arah benteng (timur), -x ke arah kota (barat). Waktu dalam frame film, 24 per detik.
 */
import * as T from 'three';
import { medicineBottle } from 'rigmo/assets/fieldProps';
import type { Line } from 'rigmo/sim/acting/dialog';
import type { Water } from 'rigmo/sim/acting/freebody';
import type { Human, V3 } from 'rigmo/sim/acting/human';
import { reachHeight } from 'rigmo/sim/redrockReach';
import { riverLevel, riverSpeed } from 'rigmo/sim/riverDepths';
import { Coin } from 'rigmo/studio/acting/coin';
import { Crowd } from 'rigmo/studio/acting/crowd';
import { Stage } from 'rigmo/studio/acting/stage';
import { BOOM, bridgeLever, bridgeOrigin, JACK_Z, KNOT, PLANK, SERGEANT_Z } from '../jembatan/redrock';
import LINES from './ucapan.json';

export { BOOM, JACK_Z, KNOT, PLANK, SERGEANT_Z, medicineBottle };
export type LineId = keyof typeof LINES;
export const stage = new Stage<LineId>({ id: 'afl_03_lolos', origin: [...bridgeOrigin], pace: 1, seed: 1887, lines: LINES as unknown as Record<LineId, Line>, far: 400 });
export const { show, bursts, cue, inSet, world, origin: ORIGIN } = stage;
export const { say, queue, on, secs } = stage.dialog;
export const { prop } = stage.things;
export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** Halus dari 0 ke 1 antara frame `a` dan `b`. */
export const ramp = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Di luar panggung. */
export const AWAY = 420;
export const lever = bridgeLever(stage);
/** Papan jungkit masih dipijak sampai frame ini. Sesudahnya semua orang memakai ruang jembatannya sendiri. */
export const tipped = { at: 1e9 };
const onPlank = (h: () => Human) => { const board = lever.on((t) => h().get('z', t)); return (t: number) => (t < tipped.at ? board(t) : stage.ground()); };

/* ───────── Pemain ───────── */
export const jack: Human = stage.person('jack', { look: 'farmer_jack', x: 0, y: PLANK.top, z: JACK_Z, yaw: 180, scale: 1, seed: 1, stride: 3, spot: false, space: onPlank(() => jack) });
export const sergeant: Human = stage.person('sersan', { look: 'redrock_sergeant', x: 0, y: PLANK.top, z: SERGEANT_Z, yaw: 0, scale: 1.1, seed: 4, stride: 3, spot: false, space: onPlank(() => sergeant) });
export const captain = stage.person('kapten', { look: 'redrock_captain', x: 0.98, z: -0.74, yaw: -17, scale: 1.05, seed: 7, stride: 3.4 });
export const recruit = stage.person('rekrut', { look: 'redrock_recruit', x: 2.02, z: -0.62, yaw: -8, scale: 0.95, seed: 9, stride: 3 });
/** Ujung barat jembatan, 46 meter dari Jack. */
export const WEST = v(-46.4, 0, -1.9);
export const wife = stage.person('istri', { look: 'farmer_wife', x: WEST.x, z: WEST.z, yaw: 90, scale: 0.95, seed: 5, stride: 3 });
/** Prajurit lain: hanya ada di adegan ini, tidak di daftar pemeran Studio. */
export const crowd = new Crowd(stage);
const soldier = (id: string, look: string, x: number, z: number, yaw: number, scale: number, seed: number, wear = {}) => crowd.person({ id, look, scale, seed, wear }, x, z, yaw);
export const rank = [
  soldier('prajurit_0', 'redrock_veteran', -3.5, -5.35, 12, 1, 21), soldier('prajurit_1', 'redrock_private', -2.25, -5.45, 6, 1.02, 26),
  soldier('prajurit_2', 'redrock_private', 2.3, -5.4, -10, 1.04, 31, { hair: '#7a4a28', face: { mustache: '#7a4a28', brow: '#5d3519' } }), soldier('prajurit_3', 'redrock_veteran', 4.2, -5.3, -16, 0.98, 36, { hair: '#3a2a20', face: { brow: '#2a1d15' } }),
];
export const boy = soldier('penabuh', 'redrock_drummer', -1.15, -5.1, 2, 0.9, 33);
export const groom = soldier('perawat', 'redrock_private', -8.35, -4.05, 40, 1, 47);
export const west1 = soldier('penjaga_barat', 'redrock_private', WEST.x + 0.1, WEST.z - 0.62, 78, 1.03, 57, { hair: '#7a5230' }), west2 = soldier('penjaga_barat_2', 'redrock_recruit', WEST.x + 0.585, WEST.z + 0.395, -118, 1, 61, { hair: '#2b1d16' });
export const HORSE = { x: -9.6, z: -3.4, yaw: 70 };
export const horse = stage.horse('kuda', { coat: 'bay', ...HORSE });
export const coin = new Coin(stage);

/* ───────── Sungai, ruang set ───────── */
const [OX, OY, OZ] = bridgeOrigin;
/** Bibir air terjun, ruang set. */
export const LIP = 57.4 - OZ;
/** Muka air di titik ini, ruang set. Lewat bibir tidak ada air lagi. */
export const level = (x: number, z: number) => (z > LIP + 0.5 ? -400 : riverLevel(x + OX, z + OZ) - OY);
export const LEVEL = level(0, 2.5);
/** Dasar sungai dan tebingnya, ruang set. */
export const bed = (x: number, z: number) => reachHeight(x + OX, z + OZ) - OY;
/** Arusnya: ke hilir, sedikit berpusar, dan menyerong ke timur mendekati bibirnya. */
export const river: Water = {
  level: (x, z) => level(x, z),
  flow: (p, t, out) => {
    const u = riverSpeed(p.z + OZ), deep = Math.max(0, level(p.x, p.z) - p.y), s = t / 24, east = Math.min(1, Math.max(0, (p.z - 14) / 14));
    return out.set(0.14 * u * Math.sin(s * 0.9 + p.z * 0.5) + 0.05 * Math.sin(s * 1.7 + p.y * 2) + 0.3 * u * east, 0.08 * u * Math.sin(s * 1.1 + p.x * 0.7 + p.y), u * Math.exp(-0.05 * deep));
  },
};
/** Satu bagian badannya, di ruang set. */
export const part = (h: Human, name: Parameters<Human['part']>[0], off?: V3) => (t: number) => inSet(h.part(name, t, off));
