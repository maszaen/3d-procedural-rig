/**
 * Pulang · panggung: tempat, pemain, benda, dan lampunya. Titik nolnya titik nol peta, jadi semua letak di sini letak di peta: lorong di
 * balik air terjun, kemah pemburu, balairung pilar, Sky Hole, hutan, sampai rumah Jack. Waktu dalam frame film, 24 per detik.
 */
import * as T from 'three';
import { medicineBottle } from 'rigmo/assets/fieldProps';
import type { Line } from 'rigmo/sim/acting/dialog';
import type { Human, V3 } from 'rigmo/sim/acting/human';
import { TubePath } from 'rigmo/sim/acting/tubePath';
import { WayPath } from 'rigmo/sim/acting/wayPath';
import { caveFloor } from 'rigmo/sim/karst';
import { climb, deepFalls, SKY } from 'rigmo/sim/karstLinks';
import { HomeSet } from 'rigmo/studio/acting/homeSet';
import { Lamps } from 'rigmo/studio/acting/lamps';
import { Pendant, ropeBurn } from 'rigmo/studio/acting/ropes';
import { Stage } from 'rigmo/studio/acting/stage';
import LINES from './ucapan.json';

export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** Halus dari 0 ke 1 antara frame `a` dan `b`. */
export const ramp = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
export type LineId = keyof typeof LINES;
export const stage = new Stage<LineId>({ id: 'afl_04_pulang', origin: [0, 0, 0], pace: 1, seed: 1889, far: 900, lines: LINES as unknown as Record<LineId, Line> });
export const { show, bursts, cue, solids } = stage;
export const { say, secs, queue, on } = stage.dialog;
export const { prop } = stage.things;

/** Muka yang sungguhan: tanpa keringat dan air mata kartun. */
export const plain = { sweat: 0, tear: 0, blush: 0, lick: 0, wave: 0 };

/* ───────── Tempat ───────── */

/** Lorong di balik air terjun, dari biraiannya sampai pintu gua besar: 699 meter. */
export const gua = new TubePath(deepFalls);
/** Kamar Bunga: titik nolnya di peta. */
export const ROOM_AT: V3 = [151.1, 0.6, 1039.5];
export const kamar = (x: number, y: number, z: number): V3 => [ROOM_AT[0] + x, ROOM_AT[1] + y, ROOM_AT[2] + z];
/** Gua besar sesudah lorong itu: dari pintunya sampai balairung pilar. */
export const balai = new WayPath([[404, 341], [410, 344], [418, 350], [424, 356], [428, 362], [436, 372], [446, 400], [456, 416], [466, 430], [474.5, 440], [476, 450], [475, 460], [475, 470]], (x, z) => caveFloor(x, z) ?? -290);
/** Lorong naik di bawah pegunungan, dan birai yang melingkar di dinding Sky Hole sampai ke hutan. */
export const naik = new TubePath(climb);
const ledge = (d: number): [number, number] => { const a = ((-35 - d) * Math.PI) / 180, m = SKY.ramp(-35 - d), r = SKY.rim(-35 - d) - m.width * 0.78; return [SKY.x + r * Math.cos(a), SKY.z + r * Math.sin(a)]; };
/** Lantai birainya hanya mengikuti putarannya, jadi tepi jurangnya tidak menyeretnya turun. */
export const birai = new WayPath(Array.from({ length: 28 }, (_, i) => ledge(10 + i * 10)), (x, z) => SKY.ramp(SKY.polar(x, z).a).y - 0.1);
/** Terasnya: tanah, dua anak tangga, papan teras, lalu lantai kamar. Tingginya diukur dari anak tangga yang terlihat. */
const front = ROOM_AT[2] - 2.1, stair = (z: number, at: number, high: number) => high * ramp(front + at - 0.05, front + at + 0.05, z);
const porch = (z: number) => stair(z, -2.21, 0.195) + stair(z, -1.91, 0.19) + stair(z, -1.58, 0.165) + stair(z, -0.03, 0.05);
/** Setapak dari Sky Hole lewat hutan sampai pintu rumahnya. */
export const setapak = new WayPath([[172, 806], [168, 818], [159, 850], [150, 885], [146, 922], [152, 946], [157, 968], [152, 988], [148, 1006], [151.2, 1020], [149.7, 1030], [149.6, 1035]], (_x, z) => porch(z));
/** Lantai di mana pun ia lewat. */
export const floorAt = (x: number, z: number) => (z > 1010 ? porch(z) : z > 815 ? 0 : z > 765 ? (SKY.inside(x, z) ? SKY.height(x, z) : (climb.floorAt(x, z) ?? 0)) : x > 401.5 ? (caveFloor(x, z) ?? -290) : gua.floor(x, z));
/** Sikap Jack yang tergeletak, dan kamera serta lampu di dekatnya: sama persis di birai ini, di lantai rumahnya, dan di gua scene berikutnya. */
export const LIE = { x: 156, y: -21.7, z: 60.3, way: 180 } as const;
export const lieCam = (f: number, at: { x: number; y: number; z: number }, near = 1) => ({ f, eye: [at.x - 0.05 - 1.07 * near, at.y + 0.17, at.z - 0.42 - 0.53 * near] as V3, at: [at.x - 0.05, at.y + 0.205, at.z - 0.42] as V3, mm: 27 });
export const lieLamp = (at: { x: number; y: number; z: number }) => v(at.x - 0.52, at.y, at.z - 0.24);

/* ───────── Pemain ───────── */

/** Titik kamera yang dihaluskan, tanpa mengintip gambar sebelumnya. */
export const calm = (fn: (t: number) => T.Vector3, w = 9) => (t: number) => { const from = show.shots.filter((q) => q.from <= t + 1e-3).pop()?.from ?? 0, o = v(0, 0, 0); for (let i = -4; i <= 4; i++) o.add(fn(Math.max(from + 0.1, t + (i / 4) * w))); return o.multiplyScalar(1 / 9); };
/** Yang tidak sedang bermain diparkir di sini. */
export const AWAY = 1000;
const person = (id: string, look: string, scale: number, seed: number) => stage.person(id, { look, x: AWAY, z: seed * 3, yaw: 0, scale, seed, stride: 3, spot: false, surface: id === 'bunga' ? undefined : (x, z) => (x > AWAY - 200 ? 0 : floorAt(x, z)) });
export const jack = person('jack', 'farmer_jack', 1, 1);
export const hunter = person('pemburu', 'cave_hunter', 1.02, 5);
export const wife = person('istri', 'farmer_wife', 0.95, 5);
export const bunga = person('bunga', 'farmer_bunga', 0.66, 6);
export const leave = (t: number, ...who: Human[]) => { for (const h of who) h.pose(t, { x: AWAY }, 1, 'cut'); };

/* ───────── Benda dan lampu ───────── */

/** Botolnya tetap di dadanya sampai diminum. */
export const vial = { until: 1e9 };
export const bottle = new Pendant(stage, jack, medicineBottle, { from: -30, get to() { return vial.until; }, length: 0.15, floor: floorAt });
ropeBurn(stage, jack, { from: -30, to: 1e6 });
export const lamps = new Lamps(stage, { glows: 4, beams: 2, cave: { cast: [jack, hunter], fill: (t) => mood.fill(t), day: (t) => mood.day(t) } });
/** Gelapnya gua: pantulan biru yang mengisinya, dan cahaya siang dari mulutnya. Diisi tiap adegan. */
export const mood = { spans: [] as Array<{ from: number; to: number; fill: number; day: number }>, fill(t: number) { return this.spans.find((q) => t >= q.from && t < q.to)?.fill ?? 0.3; }, day(t: number) { return this.spans.find((q) => t >= q.from && t < q.to)?.day ?? 0; } };
export const home = new HomeSet(stage, { at: ROOM_AT, sleeper: bunga }).solid();
