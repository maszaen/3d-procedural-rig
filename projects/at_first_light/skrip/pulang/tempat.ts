/** Pulang · yang hidup di tempatnya: tirai air terjun dari baliknya, air yang menetes dari baju Jack, tetes di dalam gua, dan batu yang menggantung rendah. */
import * as T from 'three';
import { fallsCurtain } from 'rigmo/assets/fallsCurtain';
import { WaterFx } from 'rigmo/assets/waterFx';
import { WetTrail } from 'rigmo/assets/wetTrail';
import { fineCave } from 'rigmo/studio/acting/caveSet';
import { gua, jack, stage } from './panggung';

const IN_ROOM = 1030;
/** Lantai di mana pun ia lewat. Yang di luar lorong diisi bagiannya masing-masing. */
export const floors: Array<{ z0: number; z1: number; at: (x: number, z: number) => number }> = [];
export const floorAt = (x: number, z: number) => floors.find((q) => z >= q.z0 && z < q.z1)?.at(x, z) ?? (z > IN_ROOM ? 0.6 : gua.floor(x, z));
/** Seterang apa airnya di tiap bagian, 1 = di bawah cahaya siang. */
export const shine: Array<{ from: number; to: number; k: number }> = [];
const lit = (t: number) => shine.find((q) => t >= q.from && t < q.to)?.k ?? 0.35;
export const wet = new WetTrail({ floor: floorAt, color: 0x0d0907, dark: 0.34, lit });
/** Air yang terpercik: batuknya, tetes dari langit-langit, genangan yang terinjak. */
export const water = new WaterFx({ level: (x, z) => floorAt(x, z) + 0.005, seed: 12, lit });
/** Ia basah kuyup: menetes dari siku, ujung baju, dan rambutnya antara dua frame. `much` 1 = baru keluar dari air. */
export function soaked(from: number, to: number, much = 1) {
  wet.drip(from, to, (t) => jack.part('L', t, [0, 0, -0.12]), { rate: 2.6 * much }).drip(from, to, (t) => jack.part('R', t, [0, 0, -0.12]), { rate: 2.6 * much })
    .drip(from, to, (t) => jack.part('pelvis', t, [0.1, -0.06, 0.1]), { rate: 3.4 * much, spread: 0.12 }).drip(from, to, (t) => jack.part('pelvis', t, [-0.1, -0.06, -0.08]), { rate: 3 * much, spread: 0.12 }).drip(from, to, (t) => jack.part('head', t, [0.08, -0.1, 0.17]), { rate: 1.6 * much, spread: 0.1 });
}
/** Tetes dari langit-langit di titik ini, tiap sekian frame. */
export function seep(from: number, to: number, x: number, z: number, every = 46, high = 3.2) { for (let t = from + (every * 0.4); t < to; t += every * (0.8 + 0.4 * Math.abs(Math.sin(t * 1.7)))) { wet.drip(t, t + 0.5, () => new T.Vector3(x, floorAt(x, z) + high, z), { rate: 48, spread: 0.01, size: 0.007 }); water.ring(t + Math.sqrt((2 * high) / 9.81) * 24, () => new T.Vector3(x, floorAt(x, z), z), { r: 0.22, life: 1.1, alpha: 0.4, foam: 0 }); } }

/** Batu yang menggantung setinggi keningnya di lorong gelap itu, dan beberapa di sekitarnya: [jarak dari mulut gua, ke kiri, ujungnya di atas lantai, tebal]. */
export const LOW = { s: 63.4, side: 0.05, tip: 1.47 };
const hang = (s: number, side: number, up: number, thick: number, long = 3) => ({ tip: gua.at(s, side, up).toArray() as [number, number, number], long, thick });
fineCave(stage, { tube: gua.tube, near: [[16, 100], [648, 699]], rocks: [hang(LOW.s, LOW.side, LOW.tip, 0.42), hang(LOW.s + 0.35, 0.5, 2.25, 0.24), hang(62.2, 1.7, 2.6, 0.34), hang(64.8, -1.7, 2.3, 0.36), hang(60.4, -1.9, 3.1, 0.3), hang(66.6, 1.2, 2.9, 0.32)] });

const curtain = fallsCurtain({ x: [149, 163], lip: { y: -14.9, z: 58 }, speed: 5.7, drop: 22 });
/** Tirainya hanya digambar selagi kameranya di dekat situ. */
export const falls = { until: 0 };
stage.add((set) => { set.add(curtain.mesh, wet.group, water.group); return (t) => { curtain.mesh.visible = t < falls.until; if (curtain.mesh.visible) curtain.update(t); wet.update(t); water.update(t); }; });
