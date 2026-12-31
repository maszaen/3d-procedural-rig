/**
 * Pulang · panggung: tempat, pemain, benda, dan lampunya. Titik nolnya titik nol peta, jadi semua letak di sini letak di peta: lorong di
 * balik air terjun, kemah pemburu, balairung pilar, Sky Hole, hutan, sampai rumah Jack. Waktu dalam frame film, 24 per detik.
 */
import * as T from 'three';
import { medicineBottle } from 'rigmo/assets/fieldProps';
import type { Line } from 'rigmo/sim/acting/dialog';
import type { Human, V3 } from 'rigmo/sim/acting/human';
import { TubePath } from 'rigmo/sim/acting/tubePath';
import { deepFalls } from 'rigmo/sim/karstLinks';
import { HomeSet } from 'rigmo/studio/acting/homeSet';
import { Lamps } from 'rigmo/studio/acting/lamps';
import { Pendant, ropeBurn } from 'rigmo/studio/acting/ropes';
import { Stage } from 'rigmo/studio/acting/stage';
import LINES from './ucapan.json';

export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export type LineId = keyof typeof LINES;
export const stage = new Stage<LineId>({ id: 'afl_04_pulang', origin: [0, 0, 0], pace: 1, seed: 1889, far: 900, lines: LINES as unknown as Record<LineId, Line> });
export const { show, bursts, cue, solids } = stage;
export const { say, secs, queue, on } = stage.dialog;
export const { prop } = stage.things;
/** Halus dari 0 ke 1 antara frame `a` dan `b`. */
export const ramp = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };

/** Muka yang sungguhan: tanpa keringat dan air mata kartun. */
export const plain = { sweat: 0, tear: 0, blush: 0, lick: 0, wave: 0 };

/* ───────── Tempat ───────── */

/** Lorong di balik air terjun, dari biraiannya sampai pintu gua besar: 699 meter. */
export const gua = new TubePath(deepFalls);
/** Kamar Bunga: titik nolnya di peta. */
export const ROOM_AT: V3 = [151.1, 0.6, 1039.5];
/** Sikap Jack yang tergeletak, dan kamera serta lampu di dekatnya: sama persis di birai ini, di lantai rumahnya, dan di gua scene berikutnya. */
export const LIE = { x: 156, y: -21.7, z: 60.3, way: 180 } as const;
export const lieCam = (f: number, at: { x: number; y: number; z: number }, near = 1) => ({ f, eye: [at.x - 0.05 - 1.07 * near, at.y + 0.17, at.z - 0.42 - 0.53 * near] as V3, at: [at.x - 0.05, at.y + 0.205, at.z - 0.42] as V3, mm: 27 });
export const lieLamp = (at: { x: number; y: number; z: number }) => v(at.x - 0.52, at.y, at.z - 0.24);

/* ───────── Pemain ───────── */

/** Yang tidak sedang bermain diparkir di sini. */
export const AWAY = 1000;
const person = (id: string, look: string, scale: number, seed: number) => stage.person(id, { look, x: AWAY, z: seed * 3, yaw: 0, scale, seed, stride: 3, spot: false });
export const jack = person('jack', 'farmer_jack', 1, 1);
export const hunter = person('pemburu', 'cave_hunter', 1.02, 5);
export const wife = person('istri', 'farmer_wife', 0.95, 5);
export const bunga = person('bunga', 'farmer_bunga', 0.66, 6);
export const leave = (t: number, ...who: Human[]) => { for (const h of who) h.pose(t, { x: AWAY }, 1, 'cut'); };

/* ───────── Benda dan lampu ───────── */

/** Botolnya tetap di dadanya sampai diminum. */
export const vial = { until: 1e9 };
export const bottle = new Pendant(stage, jack, medicineBottle, { from: -30, get to() { return vial.until; }, length: 0.15, floor: (x, z) => (z < 400 ? gua.floor(x, z) : -1e3) });
ropeBurn(stage, jack, { from: -30, to: 1e6 });
export const lamps = new Lamps(stage, { glows: 4, beams: 2, cave: { cast: [jack, hunter], fill: (t) => mood.fill(t), day: (t) => mood.day(t) } });
/** Gelapnya gua: pantulan biru yang mengisinya, dan cahaya siang dari mulutnya. Diisi tiap adegan. */
export const mood = { spans: [] as Array<{ from: number; to: number; fill: number; day: number }>, fill(t: number) { return this.spans.find((q) => t >= q.from && t < q.to)?.fill ?? 0.3; }, day(t: number) { return this.spans.find((q) => t >= q.from && t < q.to)?.day ?? 0; } };
export const home = new HomeSet(stage, { at: ROOM_AT, sleeper: bunga }).solid();
