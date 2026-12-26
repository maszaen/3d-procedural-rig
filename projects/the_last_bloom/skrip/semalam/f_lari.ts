/** Semalam · 6. Lari. Gerbang, ngarai, jembatan. Di belakangnya lentera, dan di ujung sana cahaya yang seharusnya tidak ada. */
import type { Human } from 'rigmo/sim/acting/human';
import { single } from 'rigmo/sim/acting/framing';
import { flat, head } from 'rigmo/sim/acting/moves';
import { travel } from 'rigmo/sim/acting/travel';
import { carryLantern } from 'rigmo/studio/acting/drill';
import { flicker } from 'rigmo/studio/acting/lamps';
import { LANTERN } from './d_ngendap';
import { vial } from './e_curi';
import { inShot } from './gudang';
import { bunga, captain, cue, DECK, guard, jack, joker, lamps, leave, porch, ramp, recruit, sergeant, show, stage, towerL, towerR, v, veteran, wife } from './panggung';

/** Sudut kamera, berurutan. */
const CANYON = 84, BRIDGE = 200, AHEAD = 322, FACE = 412, LEN = 486;
/** Lentera di ujung barat menyala satu per satu mulai frame ini. */
const LIGHT = AHEAD + 16;
export const HALT = { x: -53.4, z: DECK.z };
/** Tinggi pijakan di jalan naik ke jembatan dari timur. */
export const slope = (x: number) => DECK.y * Math.min(1, Math.max(0, (DECK.east + 12 - x) / 12));
const FAST = 7.3, flames: Array<(t: number) => ReturnType<typeof v>> = [];
/** Lentera di tangan yang terangkat setinggi bahu. */
export const lift = (h: Human, side: 'L' | 'R', from: number, to: number, up: (t: number) => number) => {
  const sd = side === 'L' ? 1 : -1;
  h.pin(side, from, to, (t) => stage.inSet(h.part('chest', t, [0.27 * sd, -0.3 + 0.36 * up(t), 0.2 + 0.14 * up(t)])), { in: 0, out: 0 });
  return carryLantern(stage, h, side, from, to).flame;
};
const jam = (n: number) => show.find('lari').f(n);

show.shot('lari', LEN, {
  setups: [
    { f: 0, name: 'gate', fstop: 5.6, shake: 0.004, cam: [{ f: 0, eye: [20.7, 0.95, 47.5], at: [20.9, 1.75, 31], mm: 28 }] },
    { f: CANYON, name: 'canyon', fstop: 5.6, shake: 0.004, cam: [{ f: CANYON, eye: [23.7, 0.85, 95.5], at: [21.2, 1.55, 82], mm: 30 }] },
    { f: BRIDGE, name: 'long bridge', fstop: 4, shake: 0.002, cam: [{ f: BRIDGE, eye: [-62.5, DECK.y + 1.5, DECK.z + 0.55], at: [-24, DECK.y + 0.95, DECK.z], mm: 140 }] },
    { f: AHEAD, name: 'lights ahead', fstop: 5, shake: 0.004, cam: [{ f: AHEAD, eye: [-45.6, DECK.y + 1.45, DECK.z + 0.9], at: [-60, DECK.y + 1.15, DECK.z - 0.1], mm: 33 }] },
    { f: FACE, name: 'trapped', fstop: 2.5, shake: 0.007, cam: [{ ...single(jack, jam, FACE + 4, { f: FACE, size: 'close', from: 24, mm: 50, x: 0.14 }), via: 'line' }, single(jack, jam, FACE + 4, { f: LEN, size: 'close', from: 24, mm: 50, x: 0.14, tight: 1.08 })] },
  ],
}, (f) => {
  leave(f(-0.5), captain, wife, bunga);
  const hold = (t: number) => stage.inSet(jack.part('chest', t, [-0.02, -0.185, 0.178])), run = { speed: FAST, swing: [1, 0] as [number, number], rolling: true };
  jack.pose(f(-0.5), { ...flat, x: 16.4, z: 20.5, y: 0, yaw: 20 }, 1, 'cut').look(f(-0.5), 'ngeden.2', 1, { sweat: 0.8 }, 'cut').gaze(f(-0.5), () => v(22, 1.2, 60), 0.4, 0.1).hand(f(-0.5), 'R', 'cengkeram', 1, { roll: -38, flex: 24, dev: 4 }, 'cut');
  jack.pin('R', f(-0.5), f(AHEAD + 44), hold, { in: 0, out: 12, by: 'palm' });
  vial.grab(f(-1), f(AHEAD + 40), 'R', { ease: 0.1 });
  const a = travel(jack, f(-0.5), [[16.4, 20.5], [19.6, 29], [21.9, 40], [22.6, 54]], { ...run, until: f(CANYON) - 1 });
  jack.pose(f(CANYON - 0.5), { x: 20.6, z: 72, yaw: 0 }, 1, 'cut').gaze(f(CANYON - 0.5), () => v(21, 1.2, 130), 0.4, 0.1).look(f(CANYON - 0.5), 'takut.2', 1, { sweat: 1 }, 'cut');
  const b = travel(jack, f(CANYON - 0.5), [[20.6, 72], [21.0, 84], [21.9, 100], [21.4, 118]], { ...run, until: f(BRIDGE) - 1 });
  jack.pose(f(BRIDGE - 0.5), { x: -13, z: DECK.z, y: slope(-13), yaw: -90 }, 1, 'cut').gaze(f(BRIDGE - 0.5), () => v(-90, DECK.y + 1.2, DECK.z), 0.4, 0.1).look(f(BRIDGE - 0.5), 'ngeden.2', 1, { sweat: 1 }, 'cut');
  const c = travel(jack, f(BRIDGE - 0.5), [[-13, DECK.z], [-30, DECK.z + 0.1], [-54, DECK.z]], { ...run, until: f(AHEAD) - 1, floor: (x) => slope(x) });
  // Menoleh lewat bahunya: lentera, makin dekat. Lalu ke depan. Sebentar lagi hutan, sebentar lagi rumah.
  const behind = (t: number) => v(jack.get('x', t) + 7, DECK.y + 1.2, DECK.z + 4.4);
  jack.gaze(f(BRIDGE + 30), behind, 0.9, 7).look(f(BRIDGE + 34), 'takut.4', 6, { sweat: 1, tear: 0 }).gaze(f(BRIDGE + 56), () => v(-90, DECK.y + 1.2, DECK.z), 0.5, 7).look(f(BRIDGE + 60), 'ngeden.2', 7, { sweat: 1 }).look(f(BRIDGE + 88), 'kagum.1', 9, { spark: 0.3, mouthOpen: 0.24, sweat: 0.9 });
  jack.pose(f(AHEAD - 0.5), { ...flat, x: -43.8, z: DECK.z, y: DECK.y, yaw: -90 }, 1, 'cut').gaze(f(AHEAD - 0.5), () => v(-90, DECK.y + 1.2, DECK.z), 0.4, 0.1);
  const d = travel(jack, f(AHEAD - 0.5), [[-43.8, DECK.z], [HALT.x, HALT.z]], { ...run, until: f(FACE) - 1 });
  for (const [k, t0, t1] of [[a, 0, CANYON], [b, CANYON, BRIDGE]] as const) { void k; stage.footsteps(jack, 'lari tanah', f(t0), f(t1), 1); }
  stage.footsteps(jack, 'lari jembatan', f(BRIDGE), f(FACE), 1); void c;
  jack.look(f(LIGHT + 6), 'sadar.2', 4, { sweat: 0.9 }).pose(d.arrive + 3, { hip: 0.93, stance: 0.13, bend: 13, L: [0.42, -0.6, 0.3], R: [0.1, -0.35, 0.42] }, 12, 'soft').hand(d.arrive, 'L', 'buka', 8, { roll: -20 }); cue(f(LIGHT + 22), 'mengerem', 1);
  // Terengah. Ke depan senapan, ke belakang lentera.
  jack.pose(f(FACE - 0.5), { ...flat, ...HALT, y: DECK.y, yaw: -90, hip: 0.93, stance: 0.13, bend: 12, L: [0.4, -0.62, 0.3], R: [0.1, -0.35, 0.42] }, 1, 'cut').look(f(FACE - 0.5), 'takut.2', 1, { sweat: 1 }, 'cut').gaze(f(FACE - 0.5), () => v(-60, DECK.y + 1.4, DECK.z), 0.7, 0.1);
  jack.gaze(f(FACE + 22), behind, 0.95, 9).look(f(FACE + 26), 'takut.4', 7, { tear: 0, sweat: 1 }).gaze(f(FACE + 48), () => v(-60, DECK.y + 1.4, DECK.z), 0.8, 9).look(f(FACE + 54), 'sedih.2', 10, { sweat: 0.8, tear: 0.3 });
  for (let i = 0; i < 7; i++) jack.kick(f(FACE - 20 + i * 14), 'bend', -4.5, 1.1, 14);
  cue(f(FACE - 6), 'terengah', 1);

  /* ───────── Pengejar: penjaga gerbang yang berbalik, lalu para pemain dadu, lalu sersan ───────── */
  const chase: Array<[Human, number, number, 'L' | 'R' | '']> = [[guard, 0, 0.9, 'L'], [joker, 13, -1.1, 'R'], [recruit, 20, 0.2, ''], [veteran, 26, 1.9, 'L'], [sergeant, 9, -2.0, '']];
  for (const [h, late, dx, side] of chase) {
    const swing: [number, number] = [side === 'L' ? 0 : 1, side === 'R' ? 0 : 1], quick = { swing, speed: FAST - 0.55 - late * 0.012 };
    h.pose(f(-0.5), { ...flat, x: h === guard ? 26.4 : 15.2 + dx, z: h === guard ? 34.3 : 14 - late * 0.12, y: 0, yaw: h === guard ? 90 : 24 }, 1, 'cut').look(f(-0.5), h === guard ? 'bosan.1' : 'marah.2', 1, {}, 'cut').gaze(f(-0.5), h === guard ? null : head(jack), 0.4, 0.1);
    if (h === guard) { h.gaze(f(3), head(jack), 0.9, 6).look(f(6), 'sadar.2', 4); travel(h, f(40), [[24.4, 39], [22.8, 56]], { ...quick, until: f(CANYON) - 1 }); }
    else travel(h, f(6 + late), [[17.5 + dx * 0.4, 21], [20.2 + dx * 0.5, 30], [21.6 + dx * 0.6, 44], [22 + dx, 60]], { ...quick, until: f(CANYON) - 1 });
    // Di ngarai dan di jembatan: satu setengah sampai tiga detik di belakangnya.
    const gap = 9.5 + late * 0.22;
    h.pose(f(CANYON - 0.5), { ...flat, x: 20.6 + dx * 0.7, z: 72 - gap, y: 0, yaw: 0 }, 1, 'cut').look(f(CANYON - 0.5), 'marah.2', 1, {}, 'cut').gaze(f(CANYON - 0.5), head(jack), 0.5, 0.1);
    const run1 = travel(h, f(CANYON - 0.5), [[20.6 + dx * 0.7, 72 - gap], [21.0 + dx * 0.8, 84], [21.7 + dx * 0.8, 100], [21.4 + dx, 120]], { ...quick, rolling: true, until: f(BRIDGE) - 1 });
    h.pose(f(BRIDGE - 0.5), { ...flat, x: -13 + gap, z: DECK.z + dx * 0.9, y: slope(-13 + gap), yaw: -90 }, 1, 'cut').gaze(f(BRIDGE - 0.5), head(jack), 0.5, 0.1);
    const run2 = travel(h, f(BRIDGE - 0.5), [[-13 + gap, DECK.z + dx * 0.9], [-40, DECK.z + dx * 0.9]], { ...quick, rolling: true, until: f(AHEAD) - 1, floor: (x) => slope(x) });
    if (h === guard || h === sergeant) { stage.footsteps(h, 'lari tanah', f(CANYON), run1.to, 0.4); stage.footsteps(h, 'lari jembatan', f(BRIDGE), run2.to, 0.3); }
    const x1 = -45.6 + late * 0.05 + (side ? 0 : 0.8);
    h.pose(f(AHEAD - 0.5), { ...flat, x: -31 + gap * 0.4, z: DECK.z + dx * 0.95, y: DECK.y, yaw: -90 }, 1, 'cut');
    travel(h, f(AHEAD - 0.5), [[-31 + gap * 0.4, DECK.z + dx * 0.95], [x1, DECK.z + dx * 1.12]], { ...quick, speed: 5.2, rolling: true });
    if (side) flames.push(lift(h, side, f(-0.5), f(LEN), (t) => (t < f(BRIDGE) ? 0.35 : 0.6)));
  }

  /* ───────── Ujung barat: tiga orang keluar dari gelap ───────── */
  // Mereka menunggu di balik tiang batunya, jadi dari jembatan tidak ada yang terlihat sampai lentera pertama keluar.
  for (const [h, x, dz, side, late] of [[porch, -61.2, 0.1, -1, 0], [towerL, -60.4, -1.35, -1, 9], [towerR, -60.0, 1.35, 1, 14]] as const) {
    h.pose(f(-0.5), { ...flat, x: -67.2 - 0.5 * late * 0.1, z: DECK.z + side * (4.9 + late * 0.03), y: DECK.y, yaw: 70, hip: 0.95 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.6, 0.1);
    const out = travel(h, f(LIGHT - 20 + late), [[-65.6, DECK.z + side * 2.5], [-63.6, DECK.z + side * 1.2 + dz * 0.4], [x, DECK.z + dz]], { speed: 4.4, swing: h === porch ? [0, 1] : [0, 0] });
    h.look(f(LIGHT + late), 'marah.1', 6); stage.footsteps(h, 'lari jembatan', f(LIGHT + late), out.to, 0.45);
  }
  flames.push(lift(porch, 'L', f(-0.5), f(LEN), (t) => 0.3 + 0.7 * ramp(f(LIGHT + 10), f(LIGHT + 30), t)));
  cue(f(LIGHT + 34), 'senapan dikokang', 1);
  for (let i = 0; i < 16; i++) cue(f(2 + i * 13), 'lonceng', Math.max(0.12, 1 - i * 0.07));
  cue(f(BRIDGE), 'sungai malam', 0.7);
});

/* ───────── Cahaya lentera ───────── */
const { from, to, f: S } = inShot('lari'), [one, two, three, west] = flames;
lamps.glow(from, to, { at: one, color: LANTERN, power: flicker(2.3, 3), reach: 7 });
lamps.glow(from, to, { at: two, color: LANTERN, power: flicker(2.2, 7), reach: 7 });
lamps.glow(from, to, { at: (t) => (t < S(AHEAD) - 0.5 ? three : west)(t), color: LANTERN, power: (t) => (t < S(AHEAD) - 0.5 ? 2.0 : 3.0), reach: 8.5 });
lamps.fill(from, to, { color: 0xc6d2f0, power: (t) => (t > S(FACE) - 0.5 ? 0.75 : 0.35) });
