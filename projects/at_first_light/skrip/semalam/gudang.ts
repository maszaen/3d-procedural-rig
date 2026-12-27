/** Semalam · gudang obat benteng: bangunannya, botol yang berayun di paku kayu, pintu, kursi, lonceng, dan cahayanya. */
import * as T from 'three';
import { medicineBottle } from 'rigmo/assets/fieldProps';
import { inkwell, nibPen, oilLamp, openLedger, papers, tinCup } from 'rigmo/assets/homeProps';
import { pegAt, STORE, storehouse } from 'rigmo/assets/storehouse';
import { Channel } from 'rigmo/sim/acting/curve';
import { Door } from 'rigmo/sim/acting/doors';
import type { V3 } from 'rigmo/sim/acting/human';
import { captain, cue, DESK, F, ORIGIN, prop, ramp, sergeant, show, stage, v, world } from './panggung';

/** Botol yang nanti diambil Jack: yang terakhir digantung sersan sore itu, paling dekat ke pintu. */
export const HERO = 16;
/** Pintu (radian), lonceng (radian), nyala lampu di meja (0..1), dan kursi: letak, putaran, dan rebahnya. */
export const door = new Channel(0), bell = new Channel(0), wick = new Channel(0);
/** Pintu gudang membuka ke halaman: dari luar ditarik, dari dalam didorong. */
export const gate = new Door({ hinge: [STORE.x + STORE.wall + 0.012, STORE.door.z0 + 0.015], along: 0, into: 90, width: STORE.door.z1 - STORE.door.z0 - 0.03, handle: { r: 0.91, y: 1.02 }, y: F, angle: door });
/** Letak lampu di atas meja: malamnya digeser sersan ke dekat kertas. */
export const lampAt = { x: new Channel(-0.78), z: new Channel(0.6) };
export const chair = { x: new Channel(STORE.chair.x), z: new Channel(STORE.chair.z), turn: new Channel(90), fall: new Channel(0) };
/** Tangan yang menarik tali lonceng: mulai kapan, dan letaknya di ruang set. */
export const ringer = { from: 1e9, to: 1e9, at: (_t: number) => v(0, 0, 0) };
/** Ayunan tiap botol berkalung, radian. */
export const swings = Array.from({ length: STORE.pegs.n }, () => new Channel(0));
/** Botol di paku ke-`i` sejak frame `from`, sampai frame `to`. */
const there: Array<{ i: number; from: number; to: number }> = [];
export const hung = (i: number, from: number, to = 1e6) => void there.push({ i, from, to });
/** Botol itu diambil di frame `t`: sejak itu pakunya kosong, siapa pun yang dulu menggantungnya. */
export const unhook = (i: number, t: number) => { for (const q of there) if (q.i === i && q.to > t) q.to = t; };
/** Disenggol: berayun seperti bandul 36 cm, satu ayunan 1,2 detik, lalu tenang. */
export const nudge = (i: number, t: number, amp: number, fade = 44) => swings[i]?.kick(t, amp, 0.83, fade);
export const pegWorld = (i: number) => world([pegAt(i)[0], pegAt(i)[1] + F, pegAt(i)[2]]);
/** Letak botol di paku ke-`i`, ruang set, untuk kamera dan tatapan. */
export const bottleAt = (i: number, t = 0) => { const [x, y, z] = pegAt(i), a = swings[i].at(t); return v(x + Math.sin(a) * 0.26, y + F - Math.cos(a) * 0.255, z); };

/* ───────── Meja kapten ───────── */
export const BOOK: V3 = [-0.77, DESK, -0.06], INK: V3 = [-0.52, DESK, 0.34];
/** Ujung pena menulis di halaman kanan, baris demi baris, dari frame `from` sampai `to`. */
export const writing = (from: number, to: number) => (t: number) => {
  const q = Math.min(to, Math.max(from, t)) - from, line = Math.floor(q / 64), u = (q % 64) / 64, busy = t < to ? 1 : 0;
  // Kapten duduk di −x: barisnya berjalan dari −z ke +z, turun ke arahnya. Di ujung baris penanya diangkat dan kembali ke depan.
  const r = Math.max(0, (u - 0.85) / 0.15), back = r * r * (3 - 2 * r), pen = busy * (r ? 0 : 1);
  return v(BOOK[0] + 0.06 - (line + back) * 0.016 + pen * 0.0035 * Math.sin(q * 1.25), DESK + 0.031 + pen * 0.004 * Math.max(0, Math.sin(q * 0.41)) + 0.022 * Math.sin(Math.PI * back), BOOK[2] + 0.03 + 0.15 * (r ? 1 - back : u / 0.85));
};

stage.add((set) => {
  const g = new T.Group(), store = storehouse(), put = <O extends T.Object3D>(o: O, x: number, y: number, z: number, turn = 0) => { o.position.set(x, y, z); o.rotation.y = turn; g.add(o); return o; };
  g.position.set(...ORIGIN);
  put(store.group, 0, F, 0);
  const lamp = oilLamp();
  put(lamp.group, -0.78, DESK, 0.6);
  put(openLedger(), ...BOOK, Math.PI / 2);
  put(inkwell(), ...INK, 0.4);
  put(papers(6, 5), -0.74, DESK, -0.6, 0.2);
  put(tinCup(0x8f8a80), -0.44, DESK, 0.6, 2.2);
  set.add(g);
  return (t) => {
    store.door.rotation.y = door.at(t);
    store.bell.rotation.x = bell.at(t);
    const w = ramp(ringer.from - 4, ringer.from + 2, t);
    store.pull(t < ringer.to && w > 0 ? v(STORE.bell[0], STORE.bell[1] - 0.3, STORE.bell[2]).lerp(ringer.at(t).setY(ringer.at(t).y - F), w) : null);
    lamp.burn(wick.at(t), t); lamp.group.position.set(lampAt.x.at(t), DESK, lampAt.z.at(t));
    store.chair.position.set(chair.x.at(t), 0, chair.z.at(t)); store.chair.rotation.set(0, (chair.turn.at(t) * Math.PI) / 180, 0);
    const down = chair.fall.at(t);
    if (down) { store.chair.rotation.order = 'YXZ'; store.chair.rotation.x = (-down * Math.PI) / 180; store.chair.position.y = 0.2 * Math.sin((down * Math.PI) / 180); }
    for (let i = 0; i < STORE.pegs.n; i++) store.hang(i, there.some((q) => q.i === i && t >= q.from && t < q.to) ? swings[i].at(t) + 0.012 * Math.sin(t * 0.05 + i * 1.9) : null);
    store.hung.done();
  };
});

/** Pena di tangan kanan kapten selagi ia di meja itu. Matanya selalu ke kertas. */
export function pen(from: number, to: number, tip: (t: number) => T.Vector3) {
  prop(nibPen, (t) => {
    if (t < from || t >= to) return null;
    const hold = captain.part('Rtip', t), end = world(tip(t)), z = end.clone().sub(hold).normalize();
    return { p: hold, q: new T.Quaternion().setFromUnitVectors(v(0, 0, 1), z) };
  });
}
/** Botol berkalung yang sedang dipegang: tangan memegang puncak talinya, botolnya menjuntai. `at` = titik pegangnya di dunia. */
export function dangling(from: number, to: number, at: (t: number) => T.Vector3, o: { sway?: (t: number) => number; turn?: number } = {}) {
  prop(() => medicineBottle({ cord: STORE.pegs.cord }), (t) => (t >= from && t < to ? { p: at(t), q: new T.Quaternion().setFromEuler(new T.Euler(0, o.turn ?? Math.PI, o.sway?.(t) ?? 0.05 * Math.sin(t * 0.22))) } : null));
}
/** Letak paku ke-`i` di sepanjang dindingnya. */
export const pegX = (i: number) => pegAt(i)[0];
let since = -1;
/** Sersan menggantung botol ke-`i` di frame `t0`. `left` = banyaknya botol di tangan kirinya sebelum itu. */
export function hangBottle(i: number, t0: number, left: number, last = false) {
  const peg = pegWorld(i), from = (t: number) => sergeant.part('Ltip', t, [0, 0.01, 0.02]);
  sergeant.pin('R', t0 - 34, t0 + 6, (t) => from(t).lerp(peg.clone().add(v(0, 0.012 + 0.05 * Math.sin(Math.PI * ramp(t0 - 24, t0, t)), -0.012)), ramp(t0 - 24, t0, t)), { space: 'world', in: 10, out: 14, by: 'pinch' });
  dangling(t0 - 24, t0, (t) => sergeant.part('Rtip', t));
  for (let k = 0; k < left; k++) dangling(since, t0 - 24, (t) => sergeant.part('L', t, [0.01, -0.03, 0.016 * (k - 1)]), { sway: (t) => 0.07 * Math.sin(t * 0.13 + k * 1.4), turn: Math.PI + (k - 1) * 0.5 });
  since = t0 - 24;
  hung(i, t0, 1e6); nudge(i, t0, last ? 0.26 : 0.2, last ? 170 : 60); nudge(i - 1, t0 + 3, 0.08); cue(t0, 'botol digantung', last ? 0.9 : 0.6);
  sergeant.gaze(t0 - 32, (t) => sergeant.headAt(t).add(v(0.12, -0.45, 0.3)), 0.5, 8).gaze(t0 - 20, () => stage.inSet(peg), 0.6, 8);
}
export const inShot = (name: string) => { const s = show.find(name); return { from: s.from - 0.5, to: s.from + s.len - 0.5, f: s.f }; };
