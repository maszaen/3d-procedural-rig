/** Kunci · Dusty, kuda penarik kereta: mengunyah, mengibas lalat, kaget kena gong, lalu jatuh cinta pada wig barunya. */
import type * as T from 'three';
import { Channel } from 'rigmo/sim/acting/curve';
import type { HorseModel } from 'rigmo/sim/horseModel';
import { cues } from './panggung';
import { hair } from './c_karet';

const DEG = Math.PI / 180, neck = new Channel(0), nod = new Channel(0), look = new Channel(0), tilt = new Channel(0), ear = new Channel(0), tail = new Channel(0);
for (let t = 10, i = 0; t < 9000; t += 46 + ((i * 29) % 37), i++) { ear.kick(t, i % 2 ? 30 : -26, 5, 5); tail.kick(t + 9, i % 2 ? 26 : -30, 1.7, 14); if (i % 3 === 0) nod.kick(t + 14, 9, 2.2, 9); }
const jump = (t: number) => { neck.to(t, -20, 2.5, 'pop'); nod.to(t, 14, 2.5, 'pop'); ear.to(t, -24, 2, 'pop'); look.to(t + 5, 46, 4, 'snap'); look.to(t + 26, 0, 6, 'soft'); neck.to(t + 24, 0, 8, 'soft'); nod.to(t + 24, 0, 8, 'soft'); ear.to(t + 24, 0, 6, 'soft'); };
for (const [i, t] of cues.filter((c) => ['gong', 'tabrakan', 'banting', 'jerit'].includes(c.name)).map((c) => c.t).sort((a, b) => a - b).filter((t, i, l) => !i || t - l[i - 1] > 45).entries()) if (t < hair.horse - 40 || i % 2) jump(t + 1.5);
// Wig mendarat. Bingung, digoyang-goyang, lalu berpose paling cantik sepanjang sisa film.
neck.to(hair.horse, 12, 1.5, 'slam'); neck.to(hair.horse + 4, -10, 4, 'pop'); ear.to(hair.horse + 3, -30, 2, 'pop'); look.kick(hair.horse + 8, 24, 3.4, 9); tilt.kick(hair.horse + 8, 16, 3.4, 9); ear.to(hair.horse + 30, 0, 5, 'soft'); neck.to(hair.horse + 26, -14, 7, 'pop'); nod.to(hair.horse + 26, 12, 7, 'pop'); look.to(hair.horse + 28, 34, 6, 'snap');
nod.kick(hair.horse + 25, 16, 5, 4); neck.kick(hair.horse + 25, -10, 4, 5); tilt.kick(hair.horse + 26, 10, 6, 5);
for (let t = hair.horse + 60, s = 1; t < 9000; t += 58, s = -s) { tilt.to(t, 9 * s, 9, 'soft'); look.to(t + 3, 24 * s, 10, 'soft'); nod.kick(t + 24, 7, 1.8, 10); }

const memo = new WeakMap<T.Object3D, { base: [number, number, number]; put: [number, number, number] }>();
/** Menambah putaran di atas pose dari mesin kuda, aman dipanggil berulang pada frame yang sama. */
function add(o: T.Object3D, x: number, y: number, z: number) {
  const r = o.rotation, now: [number, number, number] = [r.x, r.y, r.z], m = memo.get(o), same = m && now.every((v, i) => Math.abs(v - m.put[i]) < 1e-9), base = same ? m.base : now;
  r.set(base[0] + x * DEG, base[1] + y * DEG, base[2] + z * DEG, r.order); memo.set(o, { base, put: [r.x, r.y, r.z] });
}
export function actHorse(h: HorseModel, t: number) {
  const chew = Math.sin(t * 0.62) * (Math.sin(t * 0.043) > -0.35 ? 1 : 0);
  add(h.neckGroup, neck.at(t) + 2.2 * Math.sin(t * 0.09), look.at(t) * 0.35, 0);
  add(h.headGroup, nod.at(t) + 1.6 * chew, look.at(t) * 0.65, tilt.at(t) + 1.4 * Math.sin(t * 0.31) * Math.abs(chew));
  add(h.earLeftGroup, ear.at(t), 0, 0); add(h.earRightGroup, ear.at(t) * 0.6 + 4 * Math.sin(t * 0.2), 0, 0);
  add(h.tailGroup, 0, tail.at(t) + 7 * Math.sin(t * 0.13), 0);
}
