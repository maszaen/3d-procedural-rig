/** Semalam · yang hidup di sekitar mereka: penjaga jembatan, pengejar berlentera, dan kuda kapten. Ditulis sesudah semua shot. */
import { sprint } from 'rigmo/sim/acting/gait';
import { stand } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import type { Human } from 'rigmo/sim/acting/human';
import { Crowd } from 'rigmo/studio/acting/crowd';
import { aimRifle, carryLantern } from 'rigmo/studio/acting/drill';
import { flicker } from 'rigmo/studio/acting/lamps';
import { HALT, LANTERNS, STOP } from './d_lari';
import { HEAR } from './e_kepung';
import { AWAY, captain, cue, DECK, guard, jack, lamps, ramp, recruit, sergeant, show, stage, v } from './panggung';

const crowd = new Crowd(stage), R = show.find('lari'), K = show.find('kepung'), r = R.f, k = K.f, end = k(K.len);
/** Tinggi pijakan di jalan naik ke jembatan dari timur. */
const slope = (x: number) => DECK.y * Math.min(1, Math.max(0, (DECK.east + 12 - x) / 12));
const extra = (id: string, look: string, scale: number, seed: number) => crowd.person({ id, look, scale, seed }, AWAY, seed, 0);
const [left, right, lamp] = [extra('lentera_kiri', 'redrock_private', 1.02, 31), extra('lentera_kanan', 'redrock_veteran', 0.98, 36), extra('lentera_barat', 'redrock_private', 1, 42)];
/** Lentera di tangan yang terangkat setinggi bahu. */
const hold = (h: Human, side: 'L' | 'R', from: number, to: number, up: (t: number) => number) => { const sd = side === 'L' ? 1 : -1; h.pin(side, from, to, (t) => stage.inSet(h.part('chest', t, [0.27 * sd, -0.3 + 0.36 * up(t), 0.2 + 0.14 * up(t)])), { in: 0, out: 0 }); return carryLantern(stage, h, side, from, to).flame; };

/* ───────── Dari timur: sersan dan dua lentera ───────── */
const chase: Array<[Human, number, number, number, 'A' | 'L' | 'R']> = [[sergeant, -5.4, 0.55, 0.156, 'A'], [left, -4.2, -1.5, 0.152, 'R'], [right, -3.4, 1.9, 0.15, 'L']];
for (const [h, x0, dz, speed, arms] of chase) {
  const x = (t: number) => x0 - speed * (t - r(0));
  h.pose(r(-0.5), { ...flat, x: x0, z: DECK.z + dz, y: slope(x0), yaw: -90 }, 1, 'cut').look(r(-0.5), 'marah.2', 1, {}, 'cut').gaze(r(-0.5), head(jack), 0.5, 0.1);
  const run = sprint(h, r(0), r(R.len) - 0.6, (t) => [x(t), DECK.z + dz + 0.1 * Math.sin(t * 0.05 + x0)], { arms, y: (t) => slope(x(t)), first: dz > 0 ? 'L' : 'R' });
  if (h === sergeant) for (const t of run.steps) cue(t, 'lari jembatan', 0.35);
}
const eastL = hold(left, 'L', r(-0.5), end + 1, (t) => (t < k(0) ? 0.5 : 0.8)), eastR = hold(right, 'R', r(-0.5), end + 1, (t) => (t < k(0) ? 0.4 : 0.9));
// Di shot terakhir mereka sudah menutup jembatan di belakangnya.
for (const [h, x, dz, yaw] of [[sergeant, -44.4, 1.75, -98], [left, -43.6, -2.15, -80], [right, -43.0, 2.6, -104]] as const) {
  h.pose(k(-0.5), { ...flat, x: x + 1.9, z: DECK.z + dz, y: DECK.y, yaw: -90, hip: 0.95 }, 1, 'cut').look(k(-0.5), 'marah.1', 1, {}, 'cut').gaze(k(-0.5), head(jack), 0.7, 0.1);
  h.pose(k(0), { x, yaw }, 30, 'soft');
  stand(h, k(34), end, { at: [head(jack), head(captain), head(jack)], faces: ['tenang', 'marah.1', 'kesal.1', 'selidik.3'], every: 52, amp: 0.6, hands: '' });
}
// Sersan masih terengah, lalu menunjuk orangnya.
sergeant.pose(k(4), { bend: 24, hip: 0.92, A: [0.24, -0.6, 0.4] }, 12, 'soft').look(k(6), 'ngeden.2', 6, { sweat: 1 }).pose(k(38), { bend: 3, hip: 0.96 }, 14, 'soft').pose(k(48), { R: [0.12, 0.02, 0.98] }, 9, 'snap').hand(k(46), 'R', 'tunjuk', 6).look(k(48), 'marah.2', 5).pose(k(84), { R: [0.2, -0.93, 0.1], L: [0.2, -0.93, 0.1] }, 14, 'soft').hand(k(86), 'R', 'santai', 8);

/* ───────── Dari barat: penjaga jembatan keluar dari gelap ───────── */
const post: Array<[Human, number, number, number]> = [[recruit, -55.0, -1.15, 0], [guard, -55.5, 1.2, 4], [lamp, -56.5, 0.1, -3]];
for (const [h, x, dz, late] of post) {
  const t0 = r(LANTERNS - 4 + late), t1 = t0 + 40, x0 = x - 6.4;
  h.pose(r(-0.5), { ...flat, x: x0, z: DECK.z + dz, y: DECK.y, yaw: 90 }, 1, 'cut').look(r(-0.5), 'tenang', 1, {}, 'cut').gaze(r(-0.5), head(jack), 0.6, 0.1);
  sprint(h, t0, t1, (t) => { const u = (t - t0) / 40; return [x0 + 6.4 * (u < 0.7 ? u * 1.18 : 0.826 + 0.174 * (1 - (1 - (u - 0.7) / 0.3) ** 2)), DECK.z + dz]; }, { arms: h === lamp ? 'R' : '', y: DECK.y, lean: 8 });
  h.pose(t1, { ...flat, x, z: DECK.z + dz, y: DECK.y, yaw: 90, hip: 0.945, stag: 0.16, stance: 0.12, bend: h === lamp ? 4 : 9, twist: h === lamp ? 0 : -36 }, 9, 'soft').look(t0 + 6, 'marah.1', 6);
}
const westUp = (t: number) => ramp(r(LANTERNS + 26), r(LANTERNS + 40), t), west = hold(lamp, 'L', r(-0.5), end + 1, (t) => 0.3 + 0.7 * westUp(t));
stage.footsteps(guard, 'lari jembatan', r(LANTERNS - 2), r(LANTERNS + 44), 0.5);
const breast = (t: number) => stage.inSet(jack.part('chest', t, [0, -0.12, 0]));
for (const [h, late] of [[recruit, 0], [guard, 5]] as const) aimRifle(stage, h, r(-0.5), end + 1, breast, (t) => ramp(r(LANTERNS + 36 + late), r(LANTERNS + 52 + late), t));
cue(r(LANTERNS + 44), 'senapan dikokang', 1);
// Rekrut itu gemetar. Ia belum pernah membidik orang.
recruit.look(r(STOP - 6), 'takut.2', 6).look(k(-0.5), 'takut.2', 1, {}, 'cut').tremble(k(-0.5), end, 0.45, 8).look(k(24), 'takut.1', 7).gaze(k(HEAR + 40), head(captain), 0.5, 9).look(k(HEAR + 44), 'takut.3', 8);
guard.look(k(-0.5), 'marah.1', 1, {}, 'cut').look(k(30), 'selidik.3', 8).look(k(110), 'kesal.1', 8);
stand(lamp, k(2), end, { at: [head(jack), head(captain), null], faces: ['tenang', 'bingung.3', 'takut.3'], every: 56, amp: 0.6, hands: '' });

/* ───────── Kuda kapten: derapnya dulu, lalu orangnya ───────── */
stage.horse('kuda', { coat: 'bay', x: -39.4, z: DECK.z - 1.7, yaw: -74 }).only(k(-0.5), end + 60).idle(k(0), end);
cue(k(-34), 'derap', 0.9); cue(k(HEAR + 16), 'dengus kuda', 0.8);

/* ───────── Cahaya lentera ───────── */
const amber = 0xffc478, lit = (t: number) => ramp(r(LANTERNS + 4), r(LANTERNS + 22), t);
lamps.glow(r(-0.5), k(-0.5), { at: eastL, color: amber, power: flicker(2.2, 3), reach: 6 });
lamps.glow(r(-0.5), k(-0.5), { at: eastR, color: amber, power: flicker(2, 7), reach: 6 });
lamps.glow(r(-0.5), k(-0.5), { at: west, color: amber, power: (t) => 2.6 * lit(t), reach: 8 });
lamps.glow(k(-0.5), end, { at: west, color: amber, power: flicker(2.6, 5), reach: 8.5 });
lamps.glow(k(-0.5), end, { at: eastL, color: amber, power: flicker(2, 3), reach: 7 });
lamps.glow(k(-0.5), end, { at: eastR, color: amber, power: flicker(2, 7), reach: 7 });
// Cahaya lentera di muka kapten dan di koinnya.
lamps.glow(k(-0.5), end, { at: () => v(HALT.x + 0.5, DECK.y + 1.95, DECK.z - 1.7), color: 0xffc888, power: (t) => 0.35 + 0.75 * ramp(k(96), k(140), t), reach: 4.4 });
lamps.fill(r(-0.5), k(-0.5), { color: 0xd6def4, power: 0.85 });
