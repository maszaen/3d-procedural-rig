/**
 * Lolos · talinya, jeratnya, tangannya, dan air di sekitarnya sejak talinya putus. Talinya jatuh menyusul dia, hanyut, dan ujungnya
 * terjepit di sela pohon yang tenggelam. Waktu habis ia menahan Jack di lehernya. Sesudah jeratnya dilepas talinya tetap menegang di arus,
 * dengan lingkaran kosong di ujungnya: itu yang dilihat dari jembatan.
 */
import * as T from 'three';
import { waterEntry } from 'rigmo/assets/waterEntry';
import { liftOff } from 'rigmo/sim/acting/escape';
import type { V3 } from 'rigmo/sim/acting/human';
import { RopeRun } from 'rigmo/sim/acting/ropeRun';
import { gusts } from 'rigmo/sim/acting/swim';
import { Noose } from 'rigmo/studio/acting/noose';
import { fx } from './air';
import { ahead, current, FORK, gust, limbs, stream } from './arus';
import { bonds, under } from './a_koin';
import { body, bodyAt, clock as p, collar, fist, floorAt, GRIP_AT, handAt, laid, rope, slide, water } from './badan';
import { TIP } from './c_kacau';
import { SNAP } from './e_pisau';
import { DOWN, IN, OUT, WET } from './f_jatuh';
import { DIVE, FREE, GM, HAUL, JAM, JK, LIFT, LJ, loose, ML, PECAH, REACH, SLIP, YANK } from './g_asap';
import { AR, CLUTCH, GONE, LB, LW } from './h_arus';
import { bed, coin, inSet, jack, KNOT, level, LIP, ramp, show, stage, v, world } from './panggung';

const HOLE = v(...KNOT), of = (name: string) => show.find(name).f, D = of('diseret'), K = of('koin di dasar'), U = of('ke cahaya'), KT = of('ke tepi'), UJ = of('ujung talinya'), LK = of('lingkaran kosong');
bonds.slipOut('left', SNAP + 2, 6); void body;

/* ───────── Talinya selama ia masih di lehernya. Jamnya jam badannya ───────── */
const LONG = rope.long, nape = collar(), TAIL = v(0, 4.5155, -1.32), top = TAIL.distanceTo(HOLE), over = (t: number) => 1 - nape(t).distanceTo(HOLE) / LONG;
/** Dari frame simulasi ke frame filmnya, di gambar melepas jerat. */
const filmed = (t: number) => LJ(0) + (t - p(LJ(0)));
/** Arah lingkarannya terkulai dari simpulnya. Basah dan berat, ia menggantung ke bawah dari tali yang mengambang, jadi dari jembatan cuma talinya yang kelihatan. Sesudah salvo kedua arusnya mengangkatnya sampai rata di muka air. */
const sag = (t: number) => { const low = ramp(FREE + 40, KT(150), t) * (1 - ramp(JK(26), LK(-4), t)); return v(0.1 * Math.sin(t * 0.09) * low, 0.12 - 0.12 * ramp(JK(26), LK(-4), t) - (0.92 + 0.12 * Math.sin(t * 0.16)) * low, 1 - 0.42 * low).normalize(); };
/** Letak tangan kirinya di jerat yang masih di leher, ruang dada. Yang kanan bercermin, dan itu yang mengangkatnya. */
const HOLD: V3 = [0.112, 0, 0.196], HOLD_R: V3 = [-HOLD[0], HOLD[1], HOLD[2]];
const lift = liftOff(jack, { hold: HOLD, start: LIFT, clear: LIFT + 28, out: LIFT + 42, letGo: FREE, side: 32, only: 'R', drape: (t) => sag(t), rope: (f) => { const q = drawn(Math.max(f, FREE)), n = q.length - 1; return { p: world(q[n]), away: q[n - 3].clone().sub(q[n]).normalize() }; } });
/** Talinya hanyut ke pohon itu dan tersampir di selanya, ujungnya sejauh `SPARE` lewat dari sana. Makin jauh Jack terbawa makin pendek ujung itu, sampai terjepit. */
const LATE = IN + 26, SPARE = 0.95, HOOK = p(ML(48)), CAUGHT = p(JAM), END = 0.016, hung = (t: number) => END + (SPARE / LONG) * (1 - Math.min(1, Math.max(0, (t - HOOK) / (CAUGHT - HOOK))) ** 1.3);
const caught = (t: number, now: T.Vector3): T.Vector3 | null => {
  if (t < LATE) return null;
  const d = FORK.clone().sub(now), far = d.length(), step = 0.016; return far > step && t < p(U(40)) ? now.clone().addScaledVector(d, step / far) : FORK.clone();
};
const solid = (q: T.Vector3, r: number) => { const a = floorAt(q), b = limbs(q, r); return a && b ? a.add(b) : (a ?? b); };
/** Di muka air yang di antara dia dan pohon itu mengambang, jadi dari jembatan talinya kelihatan. */
const afloat = (t: number) => ramp(p(GM(0)), p(GM(30)), t) * (1 - ramp(p(DIVE), p(DIVE) + 20, t));
export const trail: RopeRun = new RopeRun({
  from: SNAP, to: p(FREE), length: LONG, start: laid, water, float: (u, t) => 0.55 + 13 * afloat(t) * ramp(0.1, 0.24, u) * (1 - ramp(0.96, 1, u)), nodes: 60,
  pins: [
    { u: 1, at: (t) => (t < p(LIFT) ? nape(t) : inSet(lift.knot(filmed(t)))) }, { u: (t) => Math.max(0, over(t)), at: (t) => (t < IN && over(t) > 0 ? HOLE : null) }, { u: (t) => Math.max(0, over(t) - top / LONG), at: (t) => (t < IN && over(t) - top / LONG > 0 ? TAIL : null) },
    { u: hung, at: caught }, { u: 1 - GRIP_AT / LONG, at: (t) => (t >= p(HAUL) ? handAt() : null) },
  ],
  solid,
});
/** Sesudah dilepas talinya naik dan mengambang di muka air. */
const rise = (u: number, t: number) => (0.5 + 24 * ramp(0.03, 0.12, u) * (1 - 0.4 * ramp(0.4, 0.6, u)) * (1 - ramp(0.94, 0.98, u))) * ramp(FREE + 16, FREE + 70, t) + 2 * ramp(0.94, 0.98, u);
/** Sesudah dilepas: talinya tetap terjepit di pohon itu dan menegang di arus. Jamnya jam filmnya. */
const pulse = gusts(Array.from({ length: 60 }, (_, i) => FREE + i * 21 + 5 * Math.sin(i * 2.3)), { rise: 5, fall: 13 });
export const after: RopeRun = new RopeRun({ from: FREE, to: LK(100), length: LONG, start: (u) => trail.spot(u, p(FREE)), water: stream(pulse), float: (u, t) => rise(u, t), nodes: 60, pins: [{ u: END, at: () => FORK }], solid });
/** Talinya sesudah dilepas. Selagi dilihat dari dalam air ia dibenamkan sejengkal, jadi permukaannya di atasnya dan bukan di tengahnya, lalu naik lagi. */
const drawn = (t: number) => { const low = 0.17 * (t < JK(0) || t >= LK(0) ? 0 : 1 - ramp(JK(34), JK(66), t)), q = after.at(t); if (low) q.forEach((p, i) => (p.y -= low * ramp(0.3, 0.9, i / (q.length - 1)))); return q; };
loose.at = (t) => { const q = drawn(Math.max(FREE, t)); return q[q.length - 1].add(v(0, 0.02, 0.24)); };
loose.mid = () => { const q = after.at(UJ(62)); return q[Math.round(q.length * 0.86)].clone(); };
/** Talinya di dunia pada frame film `t`, dari ujung jauhnya sampai dekat simpul. */
export const lines: Array<{ from: number; at: (t: number) => T.Vector3[] }> = [
  { from: TIP - 1, at: () => [world(HOLE.clone().add(v(0, 0.012, 0)))] },
  { from: SNAP, at: (t) => trail.at(p(t)).slice(0, -1).map((q) => world(q)) },
  { from: FREE, at: (t) => drawn(t).map((q) => world(q)) },
];
export const noose: Noose = new Noose(stage, jack, {
  from: TIP - 1, to: LK(101), long: LONG + 0.6, side: 32, fist: { at: 212, out: 0.058, on: (t) => (t < SNAP ? 1 : 1 - ramp(SNAP + 2, SNAP + 9, t)) },
  line: (t): T.Vector3[] => { let now = lines[0]; for (const q of lines) if (t >= q.from) now = q; const pts = now.at(t); if (pts.length === 1) { const end = noose.top(t, pts[0]); return [0, 0.25, 0.5, 0.75, 1].map((u) => pts[0].clone().lerp(end, u)); } return pts; },
  held: { L: HOLD, R: HOLD_R, on: (t) => { const both = 0.7 * ramp(D(84), D(92), t) * (1 - ramp(D(112), D(118), t)); return [both, Math.max(both, ramp(YANK + 20, YANK + 29, t))]; } },
  flat: (t) => ramp(GM(30), GM(46), t) * (1 - ramp(DIVE, DIVE + 6, t)), off: (t) => lift.off(t),
});

/* ───────── Tangannya ───────── */
jack.pin('R', TIP - 10, SNAP + 4, fist, { space: 'world', in: 12, out: 7 });
{
  // Dua kali jerat itu ditarik. Talinya basah dan simpulnya mengunci.
  for (const [side, sd] of [['L', 1], ['R', -1]] as const) { jack.pin(side, D(84), D(114), (t) => { const tug = Math.max(0, Math.sin((t - D(88)) * 0.24)); return jack.part('chest', t, [0.06 * sd + 0.012 * sd * tug, 0.02 - 0.015 * tug, 0.17 + 0.05 * tug] as V3); }, { space: 'world', in: 12, out: 8, by: 'pinch' }).hand(D(86), side, 'kait', 9); }
  jack.hand(U(0), 'A', 'rata', 8).hand(GM(8), 'A', 'longgar', 8).hand(DIVE, 'A', 'rata', 8);
  // Sesudah tersentak: satu tangan di jeratnya, satu tangan mencari talinya.
  const along = (t: number, far: number) => trail.spot(1 - far / LONG, p(t)), dir = (t: number) => along(t, 0.62).sub(along(t, 0.3)).normalize();
  jack.hand(YANK, 'A', 'buka', 3).pin('R', YANK + 16, LIFT + 6, (t) => jack.part('chest', t, HOLD_R), { space: 'world', in: 12, out: 8 }).hand(YANK + 20, 'R', 'genggam', 8);
  // Satu genggaman yang tidak pernah dilepas: dari dekat lehernya digeser ke titik tempat ia menarik dirinya.
  const hold = (t: number) => ramp(HAUL - 10, HAUL, t);
  jack.pin('L', YANK + 27, FREE + 1, (t) => (hold(t) < 1 ? world(along(t, 0.4).lerp(handAt(), hold(t))) : world(handAt())), { space: 'world', in: 13, out: 6, along: (t) => (hold(t) < 1 ? dir(t).lerp(FORK.clone().sub(handAt()).normalize(), hold(t)).normalize() : FORK.clone().sub(handAt()).normalize()), tool: true }).hand(YANK + 32, 'L', 'genggam', 7).hand(FREE - 0.5, 'L', 'buka', 4).hand(FREE + 14, 'A', 'longgar', 10).hand(KT(0), 'A', 'rata', 8);
  // Batunya licin: jarinya mencengkeram, meluncur, habis. Sekali di tepi, sekali di bibirnya.
  for (const [side, t0, t1, at] of [['R', REACH, SLIP, slide.bank], ['L', CLUTCH, GONE, slide.last]] as const) jack.pin(side, t0 - 9, t1, (t) => world(at(t)), { space: 'world', in: 9, out: 5 }).hand(t0 - 8, side, 'buka', 5, { flex: 24 }).hand(t0, side, 'cakar', 4, { flex: 36 }).hand(t1 - 6, side, 'buka', 6, { flex: 30 });
  jack.hand(SLIP + 20, 'A', 'longgar', 10).hand(LW(-4), 'A', 'rata', 8).hand(GONE + 8, 'A', 'longgar', 8);
}
/* Botolnya mengapung di ujung talinya, dan diseret arus yang sama. */
under.push([WET, K(0), 1.2, 4], [K(0), GM(PECAH), -1, 5], [DIVE + 6, YANK, -0.5, 5], [YANK, FREE, 0.5, 15], [FREE, AR(4), 0.4, 4]);

/* ───────── Air di sekitarnya ───────── */
{
  const part = (name: Parameters<typeof jack.part>[0]) => (t: number) => jack.part(name, t), mouth = (t: number) => jack.part('head', t, [0, -0.07, 0.2]), chest = part('chest');
  const surf = (t: number) => { const q = inSet(jack.part('chest', t)); return q.z > LIP - 0.1 ? null : world(v(q.x, level(q.x, q.z), q.z)); }, sure = (t: number) => () => surf(t) ?? world(v(5.4, level(5.4, LIP - 0.3), LIP - 0.3));
  // Masuk air.
  const where = () => { const q = bodyAt(IN).pelvis; return world(v(q.x, level(q.x, q.z), q.z)); };
  stage.add((set) => { let s: ReturnType<typeof waterEntry> | undefined; return (t) => { if (!s) { s = waterEntry(where(), v(0.2, -16.8, 0.5), 21); s.group.scale.setScalar(1.25); set.add(s.group); } s.update(t < WET ? (t - IN) / 24 : -1); }; });
  fx.ring(IN + 2, where, { r: 3.4, life: 3, foam: 0.7, alpha: 0.9 }).ring(IN + 8, where, { r: 2.3, life: 2.6, foam: 0.9, alpha: 0.9 }).ring(IN + 15, where, { r: 1.7, life: 2.4, foam: 0.8, alpha: 0.8 });
  // Awan gelembung yang ikut terseret turun lalu disapu arus, sisa udara dari bajunya, dan napasnya.
  fx.bubbles(WET, WET + 9, part('pelvis'), { rate: 24, size: 0.034, spread: 0.5, down: 3.4, push: 2.2 }).bubbles(WET, WET + 34, chest, { rate: 8, size: 0.024, spread: 0.36, down: 1.6, push: 1.6 }).bubbles(WET + 30, WET + 80, chest, { rate: 2, size: 0.013, spread: 0.3 });
  fx.bubbles(D(56), D(64), mouth, { rate: 3, size: 0.018, spread: 0.04, push: 0.3 }).bubbles(D(100), D(118), mouth, { rate: 5, size: 0.022, spread: 0.05, push: 0.5 });
  for (const n of [18, 52, 88]) fx.bubbles(U(n), U(n + 12), mouth, { rate: 2.6, size: 0.017, spread: 0.04, push: 0.35 });
  // Muncul: semburan, lalu tiap ombak yang menutup mukanya.
  const B0 = GM(PECAH);
  fx.wake(B0 + 1, DIVE + 8, surf, { every: 4, r: 1.05, hard: 0.85 }).spurt(B0 - 5, () => sure(B0 - 5)(), { up: 1.8, wide: 0.7, n: 30, size: 0.011 }).spurt(B0 - 1, sure(B0), { up: 4.2, wide: 1.5, n: 120, size: 0.013 }).spurt(B0 + 2, sure(B0 + 1), { up: 3.2, wide: 1.8, n: 110, size: 0.012 }).ring(B0 - 5, sure(B0 - 5), { r: 0.8, life: 1.4, foam: 0.5, alpha: 0.8 }).ring(B0, sure(B0), { r: 1.9, life: 2.2, foam: 0.95, alpha: 0.95 }).ring(B0 + 5, sure(B0 + 5), { r: 1.4, life: 2, foam: 0.9, alpha: 0.9 });
  for (let n = 9; n < 88; n += 8) fx.spurt(B0 + n, () => sure(B0 + n)().add(v(0.34 * (n % 2 ? 1 : -1), 0, -0.2)), { up: 1.7, wide: 0.9, n: 18, size: 0.009, along: v(0, 0, 1.2) });
  fx.drip(B0, B0 + 84, part('head'), { rate: 3, spread: 0.32, fling: 0.35 }).drip(B0, B0 + 60, part('L'), { rate: 1.4, spread: 0.09 }).drip(B0, B0 + 60, part('R'), { rate: 1.6, spread: 0.09 });
  // Menyelam, tersentak, dan lepas.
  fx.bubbles(DIVE + 2, DIVE + 30, mouth, { rate: 5, size: 0.022, spread: 0.06, push: 0.5 }).bubbles(DIVE, DIVE + 24, chest, { rate: 5, size: 0.016, spread: 0.36, down: 0.8 }).bubbles(YANK, YANK + 14, mouth, { rate: 7, size: 0.024, spread: 0.06, push: 0.7 }).bubbles(YANK, YANK + 8, chest, { rate: 6, size: 0.014, spread: 0.4, push: 0.8 });
  fx.bubbles(JAM - 1, JAM + 5, () => world(FORK), { rate: 5, size: 0.012, spread: 0.12, push: 0.6 }).bubbles(YANK - 1, YANK + 6, () => world(FORK), { rate: 6, size: 0.014, spread: 0.2, push: 0.8 });
  for (const n of [HAUL + 8, HAUL + 34, LIFT + 14]) fx.bubbles(n, n + 9, mouth, { rate: 3, size: 0.018, spread: 0.04, push: 0.4 });
  fx.bubbles(FREE, FREE + 16, chest, { rate: 6, size: 0.016, spread: 0.4, push: 0.9 }).bubbles(KT(56), KT(68), mouth, { rate: 3, size: 0.018, spread: 0.04, push: 0.4 }).bubbles(REACH, REACH + 8, (t) => world(slide.bank(t)), { rate: 4, size: 0.01, spread: 0.12, push: 0.5 });
  // Tali yang menegang mengiris muka airnya.
  fx.wake(UJ(20), JK(0), (t) => { const q = loose.at(t); q.y = level(q.x, q.z); return world(q); }, { every: 9, r: 0.2, hard: 0.2 });
  // Di hilir.
  fx.wake(AR(4), LW(112), surf, { every: 4, r: 0.95, hard: 0.85 }).wake(CLUTCH, GONE + 4, surf, { every: 4, r: 0.6, hard: 0.7, held: () => true }).spurt(AR(3), sure(AR(3)), { up: 3.2, wide: 1.4, n: 90, size: 0.012 }).drip(AR(4), AR(60), part('head'), { rate: 1.6, spread: 0.3, fling: 0.3 });
  for (let t = LW(6), k = 0; t < LW(126); t += 10, k++) { const s = k % 2 ? 'L' : 'R'; fx.spurt(t, () => { const q = inSet(jack.part(s, t)); return world(v(q.x, level(q.x, Math.min(q.z, LIP - 0.3)), Math.min(q.z, LIP - 0.3))); }, { up: 2.2, wide: 1.1, n: 34, size: 0.011 }); }
  for (let t = CLUTCH; t < GONE; t += 3) fx.spurt(t, sure(t), { up: 2.3, wide: 1.2, n: 16, size: 0.01, along: v(0, 0, 1.8) });
  fx.spurt(LB(6), () => world(v(5.9, level(5.9, LIP - 0.3), LIP - 0.3)), { up: 3, wide: 1.8, n: 90, size: 0.013, along: v(0, 0, 3) });
  // Arusnya sendiri, di semua gambar yang kameranya di dalam air: pasir, gelembung halus, dan daun yang lewat, tersentak bersama badannya.
  for (const [a, b, z, far] of [[WET, K(0), 4, 2.6], [K(0), U(0), 5, 2.6], [U(0), GM(PECAH + 1), 6.5, 2.4], [ML(0), of('asapnya')(0), 12.5, 2.2], [LJ(0), KT(0), 13.6, 1.7], [KT(0), UJ(0), 18, 2.6], [JK(0), LK(0), 13.6, 1.8]] as const) fx.stream(a, b, ahead(far), { speed: (t) => current(z) * (0.8 + 0.9 * gust.at(t)), n: 360, leaves: 18, box: [6.4, 4.4, 7.2] });
}
void OUT;
/* Koinnya berkilau di dasar. */
DOWN.y = bed(DOWN.x, DOWN.z) + 0.05;
coin.give(K(-0.5), U(-0.5), (t) => ({ p: world(DOWN), e: [-1.24 + 0.1 * Math.sin(t * 0.31), 0.3, 0.12], s: 1.9 }));
