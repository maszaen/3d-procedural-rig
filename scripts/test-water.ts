/** Badan dan tali di dalam air: menukik, terbentang di ujung tali, menyambar pegangan, tali yang mengambang dan terjepit di sela pohon.
 *  npm test water */
import * as T from 'three';
import { sunkenTree } from '../src/assets/riverbed';
import { FreeBody, type Attitude, type Water } from '../src/sim/acting/freebody';
import { RopeRun } from '../src/sim/acting/ropeRun';
import { across, bowled, gusts, plunge, streamer, tread } from '../src/sim/acting/swim';
import { takeFrame } from '../src/sim/acting/take';
import { DIM } from '../src/sim/dims';

let bad = 0;
const check = (ok: boolean, name: string, detail = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'GAGAL'} ${name}${detail ? '  ' + detail : ''}`);
};
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z), river: Water = { level: () => 0, flow: (_p, _t, out) => out.set(0, 0, 1.8) }, still: Water = { level: () => 0, flow: (_p, _t, out) => out.set(0, 0, 0) };
const start = (y: number, yaw = 0) => { const q = takeFrame(); q.pelvis.set(0, y, 0); q.torso.setFromAxisAngle(v(0, 1, 0), yaw); q.head.copy(q.torso); for (const i of [0, 1] as const) { const s = i ? -1 : 1; q.hand[i].set(s * 0.4, 0.3, 0.2).applyQuaternion(q.torso); q.elbow[i].set(s * 0.3, 0.25, 0.05).applyQuaternion(q.torso); q.knee[i].set(s * 0.09, -0.42, 0.05).applyQuaternion(q.torso); q.ankle[i].set(s * 0.09, -0.84, 0).applyQuaternion(q.torso); q.toe[i].set(0, -0.4, 0.9).normalize().applyQuaternion(q.torso); } return q; };
const quiet = (q: Attitude) => { q.look = null; q.wind = null; q.face = null; q.turn = 0; q.upright = 0; q.tip = [0, 0]; q.thrust.set(0, 0, 0); q.air = 1; q.lock = 0; };
/** Loncatan satu frame satu tangan di rekamannya, meter. */
const popped = (take: { at: (t: number) => ReturnType<typeof takeFrame> }, from: number, to: number, i: 0 | 1) => { let most = 0; const at = (t: number) => { const q = take.at(t); return q.hand[i].clone().add(q.pelvis); }; for (let t = from + 2; t < to - 1; t++) { const d = at(t).distanceTo(at(t - 1)) - 1.7 * Math.max(at(t - 1).distanceTo(at(t - 2)), at(t + 1).distanceTo(at(t))); most = Math.max(most, d); } return most; };

/* ───────── Menukik ───────── */
for (const turn of [0, 60, 150, -150]) {
  const b = new FreeBody({ water: still, quick: 7 }).stand(start(-0.5)), up = v(0, 1, 0), aim = v(Math.sin((turn * Math.PI) / 180), 0, Math.cos((turn * Math.PI) / 180));
  const take = b.record(0, 96, (t, q, me) => { quiet(q); plunge(t, q, me, { yaw: turn, steep: 130, flat: 86, down: 40 }); }), dir = (t: number) => up.clone().applyQuaternion(take.at(t).torso), low = Math.min(...Array.from({ length: 50 }, (_, i) => dir(i).y)), end = dir(94), deep = -take.at(94).pelvis.y;
  check(low < -0.15 && deep > 1, `menukik ke ${turn} derajat: kepalanya di bawah dan ia benar-benar turun`, `paling curam ${((Math.acos(low) * 180) / Math.PI).toFixed(0)} derajat dari tegak, dalamnya ${deep.toFixed(1)} m`);
  check(end.setY(0).normalize().dot(aim) > 0.8, `menukik ke ${turn} derajat: sesudah mendatar kepalanya ke arah yang diminta`, `meleset ${((Math.acos(Math.min(1, end.dot(aim))) * 180) / Math.PI).toFixed(0)} derajat`);
}
/* ───────── Tertahan di tali ───────── */
{
  const hook = v(0, -1.5, -4), tie = 3, b = new FreeBody({ water: river, quick: 7, ties: [{ joint: 'neck', to: (t) => (t < 60 ? null : hook), length: tie, ease: 5 }] }).stand(start(-1.4));
  const take = b.record(0, 190, (t, q, me) => { quiet(q); if (t < 60) tread(t, q); else { q.upright = 1.6; streamer(q, me, hook.clone().sub(me.at('neck')), 62); } q.thrust.y += 0.6; }), neck = (t: number) => { const q = take.at(t); return v(0, DIM.torsoLen, 0).applyQuaternion(q.torso).add(q.pelvis); };
  const far = Math.max(...Array.from({ length: 60 }, (_, i) => neck(120 + i).distanceTo(hook))), q = take.at(186), feet = q.ankle[0].clone().add(q.ankle[1]).multiplyScalar(0.5).add(q.pelvis);
  check(far < tie + 0.03, 'tertahan di tali: tidak pernah lebih jauh dari panjangnya', `${far.toFixed(2)} dari ${tie} m`);
  check(feet.z > neck(186).z + 0.5, 'tertahan di tali: badannya terbentang, kakinya di hilir kepalanya', `${(feet.z - neck(186).z).toFixed(2)} m`);
}
/* ───────── Menyambar pegangan ───────── */
{
  const rock = v(0.1, -0.6, 0.6), b = new FreeBody({ water: still, quick: 7, ties: [{ joint: 'R', to: (t) => (t < 40 || t > 90 ? null : rock), length: 0.035, ease: 10 }] }).stand(start(-0.8));
  const take = b.record(0, 120, (t, q, me) => { quiet(q); if (t < 40) across(t, q, me, { way: 0, lean: 40 }); else tread(t, q); q.thrust.multiplyScalar(0.2); }), hand = (t: number) => { const q = take.at(t); return q.hand[1].clone().add(q.pelvis); };
  const off = Math.max(...Array.from({ length: 36 }, (_, i) => hand(52 + i).distanceTo(rock))), jump = popped(take, 0, 120, 1);
  check(off < 0.06, 'menyambar pegangan: tangannya sampai dan tetap di sana', `${(off * 100).toFixed(1)} cm`);
  check(jump < 0.05, 'menyambar pegangan: tangannya menjangkau, tidak meloncat ke sana', `${(jump * 100).toFixed(1)} cm`);
}
/* ───────── Berganti gerakan ───────── */
{
  const b = new FreeBody({ water: river, quick: 7 }).stand(start(-2)), take = b.record(0, 110, (t, q) => { quiet(q); if (t < 50) bowled(t / 50, q, { yaw: 0, roll: 30 }); else tread(t, q, { hard: 1.2 }); }), jump = Math.max(popped(take, 0, 110, 0), popped(take, 0, 110, 1));
  check(jump < 0.05, 'dari terguling ke menginjak air: tangannya tidak meloncat', `${(jump * 100).toFixed(1)} cm`);
  const k = gusts([10, 40], { rise: 5, fall: 20 }); check(k(9) === 0 && k(15) > 0.95 && k(36) === 0 && k(45) > 0.95, 'sentakan arus: naik cepat, mereda pelan, lalu tenang');
}
/* ───────── Tali yang mengambang, dan sela pohon ───────── */
{
  const flow: Water = { level: () => 0, flow: (_p, _t, out) => out.set(0, 0, 2.4) }, line = (float: number | ((u: number) => number)) => new RopeRun({ from: 0, to: 200, length: 10, start: (u) => v(0, -1.8, u * 9.9), water: flow, float, nodes: 50, pins: [{ u: 0, at: () => v(0, -1.8, 0) }] }).at(200), up = line(18), flat = line(0);
  check(up[50].y > -0.05 && up[42].y > -0.15 && flat[50].y < -1.7, 'tali: yang mengapung sampai ke muka air, yang netral tetap di kedalamannya', `${up[50].y.toFixed(2)} dan ${flat[50].y.toFixed(2)} m`);
  const tree = sunkenTree({ root: [-8, -8, -2], tip: [0, -1.5, 3], thick: 0.42, seed: 23 });
  check(!tree.solid(tree.fork, 0.004), 'pohon tenggelam: selanya kosong selebar tali');
  check(!!tree.solid(tree.fork.clone().addScaledVector(v(0.83, 0.2, 0.5).normalize(), -0.12), 0.01), 'pohon tenggelam: makin ke pangkalnya selanya tertutup kayu');
}
process.exit(bad ? 1 : 0);
