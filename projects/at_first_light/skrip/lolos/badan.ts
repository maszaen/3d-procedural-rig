/**
 * Lolos · badan Jack sejak papannya hilang: satu simulasi yang berjalan terus, dari tergantung, jatuh, tenggelam, sampai muncul lagi.
 * Ototnya yang ditulis di sini. Berat, air, arus, dan talinya mengurus sisanya. Tali di lehernya dihitung dari badannya.
 */
import * as T from 'three';
import { DIM } from 'rigmo/sim/dims';
import { frameOf, FreeBody, keyed, sway, type Attitude } from 'rigmo/sim/acting/freebody';
import type { V3 } from 'rigmo/sim/acting/human';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat } from 'rigmo/sim/acting/moves';
import { note } from 'rigmo/sim/acting/moveList';
import { RopeRun } from 'rigmo/sim/acting/ropeRun';
import { adrift, climb, flutter, kickOnce, thrash } from 'rigmo/sim/acting/swim';
import { BodyTake, takeFrame } from 'rigmo/sim/acting/take';
import { waterEntry } from 'rigmo/assets/waterEntry';
import { Noose } from 'rigmo/studio/acting/noose';
import { ROPE } from '../jembatan/redrock';
import { fx } from './air';
import { bonds, bottle, under } from './a_koin';
import { TIP } from './c_kacau';
import { SNAP } from './e_pisau';
import { DOWN, IN, OUT, OVER, WET } from './f_jatuh';
import { bed, coin, jack, KNOT, level, LEVEL, ramp, river, show, stage, v, world } from './panggung';

const HOLE = v(...KNOT), yawQ = (deg: number) => new T.Quaternion().setFromAxisAngle(v(0, 1, 0), (deg * Math.PI) / 180), at = (name: string) => show.find(name).f;
export const smooth = (keys: Array<[number, number]>) => { const k = keyed<'hy'>(keys.map(([t, hy]) => [t, { hy }])), q = { hy: 0 } as Attitude; return (t: number) => { k(t, q); return q.hy; }; };

/* ───────── Tergantung ───────── */
jack.pose(TIP - 0.5, { ...flat, twist: 0, side: 0, bend: 0, lean: 0 }, 1, 'cut');
const start = frameOf(jack, TIP - 0.01), neck0 = start.pelvis.clone().add(v(0, DIM.torsoLen, 0).applyQuaternion(start.torso)), LONG = HOLE.distanceTo(neck0) + 0.2;
let tied = true;
export const body = new FreeBody({ water: river, ties: [{ joint: 'neck', to: () => (tied ? HOLE : null), length: LONG }], drag: 2.4, calm: 0.5 }).stand(start);
const M = at('mati'), TL = at('sepanjang tali'), turning = smooth([[TIP, 180], [TIP + 40, 196], [M(40), 168], [M(120), 188], [M(236), 172], [at('disuruh')(90), 182], [TL(0), 184], [TL(60), 206], [TL(112), 250], [TL(150), 252], [SNAP, 246]]);
const hung = body.record(TIP, SNAP - TIP, (t, q) => {
  const u = t - TIP, tired = ramp(TIP + 34, M(12), t);
  q.L = [0.1, -0.78, -0.52]; q.R = [0.02, 0.2, 0.42]; q.arms = 7 - 4 * tired; q.neck = 13 - 5 * ramp(M(20), M(62), t); q.hp = 8 - 22 * ramp(M(24), M(80), t);
  // Kepalanya terkulai menjauhi kepalan yang menahan talinya: dari jembatan yang kelihatan cuma kepala yang jatuh.
  q.hr = -7 + 25 * ramp(M(24), M(80), t);
  q.wind = { yaw: turning(t) + 3 * sway(t, 7, 0.09), rate: 60 };
  q.LF = [0.04, -0.98, 0.04]; q.RF = [0.05, -0.97, 0.02]; q.toes = 62; q.legs = 1.5;
  if (u < 5) q.legs = 7; else if (t < M(6)) thrash(t, q, 1 - 0.7 * tired);
  kickOnce(t, q, M(16), 1); kickOnce(t, q, M(38), 0.75);
  // Sesudah itu pura-pura mati: ototnya hanya cukup untuk tidak terpuntir.
  if (t > M(60)) { q.legs = 1.5; q.arms = 3; }
  // Di ujung tali itu kepalanya terangkat sedikit, ke arah orang yang memegang pisau.
  if (t > TL(106)) { q.look = v(-1.4, 1.5, -0.4); q.neck = 8 + 4 * ramp(TL(106), TL(126), t); q.hr = 18 - 10 * ramp(TL(106), TL(126), t); }
});
jack.perform(hung, { in: 1, out: 0, arms: [0, 0], limbs: 0, limp: { until: SNAP + 1, out: 1 } }); note(jack, TIP, 'tergantung di tali', 'kepalannya di dalam jerat, menendang, lalu diam');
/** Kepalan kanannya di antara tali dan leher, dari sebelum papannya jatuh. */
const fist = (t: number) => jack.part('chest', t, [-0.092, 0.058, 0.15]);
jack.pose(TIP - 6, { R: [0.1, 0.12, 0.42], re: -34 }, 7, 'snap').hand(TIP - 6, 'R', 'kepal', 5, { flex: 20 });
jack.look(at('mati')(50), 'tenang', 10, { eyeOpen: 0.45, lidL: 0.62, lidR: 0.62 });
jack.hands[1].ch.flex.buzz(TL(92), SNAP, 2.6, 11, 4); jack.hands[1].ch.dev.buzz(TL(92), SNAP, 1.8, 9, 6); breathe(jack, TL(96), SNAP, { rate: 44, deep: 0.25 });

/* ───────── Jatuh dan tenggelam. Jam badannya `p`, dan gambarnya mundur sebentar waktu kameranya masuk ke air ───────── */
tied = false; bonds.slipOut('left', SNAP + 2, 6);
const p = (t: number) => t - OVER, B = at('botolnya utuh'), K = at('koin di dasar'), S = at('simpulnya mengunci'), U = at('ke cahaya'), END = p(OUT);
under.push([WET, B(4), 0.4], [B(4), K(4), 1.6], [K(4), OUT, -6]);
const arms = keyed<'L' | 'R'>([
  [SNAP, { L: [0.3, -0.7, -0.4], R: [0.1, 0.2, 0.42] }], [SNAP + 10, { L: [0.72, 0.3, 0.3], R: [0.62, 0.42, 0.35] }], [SNAP + 26, { L: [0.6, 0.62, 0.2], R: [0.7, 0.4, 0.4] }], [IN - 2, { L: [0.22, 0.9, 0.2], R: [0.2, 0.88, 0.25] }],
  [IN + 26, { L: [0.75, 0.42, 0.3], R: [0.7, 0.3, 0.35] }], [p(B(6)), { L: [0.62, 0.2, 0.5], R: [0.7, 0.05, 0.4] }],
]);
/** Hadapnya di dalam air: membelakangi talinya, yang hanyut lebih dulu ke hilir. */
const facing = smooth([[IN, 206], [IN + 40, 200], [p(B(20)), 196], [p(K(20)), 200], [p(S(20)), 208], [p(OUT), 206]]);
const dive = body.record(SNAP, END - SNAP, (t, q, b) => {
  const f = t + OVER, u = t - IN;
  q.wind = null; q.lock = 0; q.thrust.set(0, 0, 0); q.neck = 12; q.air = 1 - 0.55 * ramp(p(S(20)), p(U(60)), t); q.look = null; q.hr = 0;
  arms(t, q); q.arms = 9;
  if (u < 0) {
    // Tidak ada yang bisa dilakukan selain mencari pijakan. Kakinya baru rapat menjelang air.
    q.LF = [0.08, -0.86, 0.26 + 0.12 * Math.sin(t * 0.5)]; q.RF = [0.08, -0.88, 0.06 - 0.12 * Math.sin(t * 0.5)]; q.legs = 9; q.toes = 58; q.hp = -16;
    const near = ramp(IN - 13, IN - 5, t); if (near > 0) { q.LF = [0.03, -0.86 - 0.13 * near, 0.26 * (1 - near) + 0.02]; q.RF = [0.03, -0.88 - 0.11 * near, 0.02]; q.legs = 9 + 12 * near; q.toes = 58 + 20 * near; q.lock = near; }
    q.face = yawQ(246 - 40 * ramp(SNAP, IN, t)); q.turn = 3.4;
    return;
  }
  // Lurus menembus air, lalu lemas dan melayang.
  const loose = ramp(IN + 13, IN + 34, t), late = b.speed('pelvis').z;
  q.lock = 1 - ramp(IN + 9, IN + 18, t);
  q.LF = [0.03, -0.99, 0.02]; q.RF = [0.03, -0.99, 0.02]; q.legs = 40 - 36 * loose; q.toes = 80; q.hp = -10 * (1 - loose); q.face = yawQ(206); q.turn = 2.2 * (1 - loose) + 0.6;
  // Yang sadar mencari tegaknya sendiri.
  if (u > 16) { q.face = null; q.turn = 0; q.upright = 0.75 * ramp(IN + 20, IN + 84, t); q.tip = [0, 8]; q.wind = { yaw: facing(t), rate: 70 }; } else q.upright = 0;
  if (loose > 0.5) { const keep = q.legs; adrift(t, q, 3); q.legs = Math.max(keep * (1 - loose), 2.4); q.neck = 8; }
  // Di balik tiang jembatan arusnya pelan: badannya hampir tinggal di tempat.
  if (u > 20) q.thrust.set(0, 0, T.MathUtils.clamp(-2.6 * (late - 0.1), -2.4, 2.4));
  if (f >= B(-14)) { q.look = b.spot(0.16, 0.36, 0.5); q.neck = 9; q.arms = 4; }
  if (f >= K(-6)) { q.look = DOWN.clone(); q.neck = 11; }
  if (f >= S(-4)) {
    // Dua tangan di simpulnya. Kakinya ikut berusaha.
    q.look = null; q.hp = 12 + 9 * Math.sin(f * 0.21); q.hy = 14 * Math.sin(f * 0.13); q.L = [0.02, 0.28, 0.42]; q.R = [0.02, 0.28, 0.42]; q.arms = 11; flutter(t, q, { rate: 1.1 + 0.9 * ramp(S(40), S(100), f), wide: 0.3, bend: 0.14 }); q.legs = 8;
    q.to = v(b.at('pelvis').x, LEVEL - 4.3, b.at('pelvis').z); q.pull = 0.9; q.most = 1.4;
  }
  if (f >= U(0)) {
    q.to = null; q.look = b.at('head').add(v(0.1, 2.2, 0.35)); q.hp = 0; climb(t, q, b, { hard: 0.62 * (1 - 0.8 * ramp(U(58), U(80), f)), every: 33 }); q.thrust.z = T.MathUtils.clamp(-2.6 * (late - 0.4), -2.4, 2.4);
    // Sepelan apa pun, ia tidak sampai ke permukaan sebelum gambarnya berganti.
    const deep = level(b.at('head').x, b.at('head').z) - b.at('head').y; if (deep < 1.5) q.thrust.y -= (1.5 - deep) * 5;
    q.tip = [0, 6]; q.upright = 1;
    // Napasnya habis. Tangan yang terakhir cuma terulur ke cahaya.
    const reach = ramp(U(64), U(82), f); if (reach > 0) { q.legs = 4; q.LF = [0.06, -0.96, 0.12]; q.RF = [0.06, -0.95, -0.04]; q.R = [0.08, 0.98, 0.14]; q.L = [0.4, -0.5 * reach, 0.3]; q.arms = 10; }
  }
});
/* Dua potong: di udara, lalu di dalam air dengan jam yang mundur. */
export const cutTake = (from: number, to: number, src: BodyTake, shift: number) => { const out = new BodyTake(from, 1), q = takeFrame(); for (let t = from; t <= to; t++) out.push(src.at(t - shift, q)); return out; };
export const fallTake = cutTake(SNAP, WET + 3, dive, 0), wetTake = cutTake(WET, OUT, dive, OVER);
jack.perform(fallTake, { in: 0, out: 0, limbs: 5, limp: { until: 1e7, out: 1 } }).perform(wetTake, { in: 0, out: 0, limbs: 0, limp: { until: 1e7, out: 1 } });
jack.hand(SNAP + 3, 'A', 'buka', 5).hand(IN, 'A', 'longgar', 4).hand(at('di dalam air')(30), 'A', 'santai', 14); note(jack, SNAP, 'jatuh ke air', 'lima belas meter, kaki duluan, talinya di belakang'); note(jack, at('ke cahaya')(0), 'berenang ke atas', 'dayungan dua tangan, talinya terseret');

/* ───────── Talinya ikut ───────── */
/** Tempat simpulnya di leher, ruang set. */
export const collar = (take: BodyTake, side = 32) => { const q = takeFrame(), a = (side * Math.PI) / 180, off = v(Math.sin(a) * 0.17, DIM.torsoLen + 0.09, -Math.cos(a) * 0.17); return (t: number) => { take.at(t, q); return off.clone().applyQuaternion(q.torso).add(q.pelvis); }; };
const nape = collar(dive), first = [...ROPE.path.slice(1), nape(SNAP)], spans = first.slice(1).map((q, i) => q.distanceTo(first[i])), TOTAL = spans.reduce((a, b) => a + b, 0);
const along = (u: number) => { let d = u * TOTAL; for (let i = 0; i < spans.length; i++) { if (d <= spans[i] || i === spans.length - 1) return first[i].clone().lerp(first[i + 1], Math.min(1, d / spans[i])); d -= spans[i]; } return first[0].clone(); };
const TAIL = v(0, 4.5155, -1.32), top = TAIL.distanceTo(HOLE), over = (t: number) => 1 - nape(t).distanceTo(HOLE) / TOTAL;
/** Tali selama jatuh dan di dalam air, menurut jam badannya. */
export const trail = new RopeRun({
  from: SNAP, to: END, length: TOTAL, start: along, water: river, float: 0.55, nodes: 52,
  pins: [{ u: 1, at: nape }, { u: (t) => Math.max(0, over(t)), at: (t) => (over(t) > 0 ? HOLE : null) }, { u: (t) => Math.max(0, over(t) - top / TOTAL), at: (t) => (over(t) - top / TOTAL > 0 ? TAIL : null) }],
  solid: (q) => { const low = bed(q.x, q.z) + 0.03; return q.y < low ? v(0, low - q.y, 0) : null; },
});
/** Talinya di dunia pada frame film `t`, dari ujung jauhnya sampai dekat simpul. Diisi juga oleh bagian berikutnya. */
export const lines: Array<{ from: number; at: (t: number) => T.Vector3[] }> = [
  { from: TIP - 1, at: () => [world(HOLE.clone().add(v(0, 0.012, 0)))] },
  { from: SNAP, at: (t) => trail.at(t).slice(0, -1).map((q) => world(q)) },
  { from: WET, at: (t) => trail.at(t - OVER).slice(0, -1).map((q) => world(q)) },
];
export const noose: Noose = new Noose(stage, jack, {
  from: TIP - 1, to: 1e6, long: 9.4, side: 32, fist: { at: 212, out: 0.058, on: (t) => (t < SNAP ? 1 : 1 - ramp(SNAP + 2, SNAP + 9, t)) },
  line: (t): T.Vector3[] => { let now = lines[0]; for (const q of lines) if (t >= q.from) now = q; const pts = now.at(t); if (pts.length === 1) { const end = noose.top(t, pts[0]); return [0, 0.25, 0.5, 0.75, 1].map((u) => pts[0].clone().lerp(end, u)); } return pts; },
});
jack.pin('R', TIP - 10, SNAP + 4, fist, { space: 'world', in: 12, out: 7 });

/* ───────── Tangannya di dalam air ───────── */
/* Botolnya mengapung di depan dadanya. Ditangkap, diangkat ke depan matanya, di samping mukanya supaya terlihat juga oleh kita. */
const shown = (t: number) => jack.part('chest', t, [0.2, 0.0, 0.33]);
jack.pin('L', B(16), K(14), (t) => bottle.swing.end(Math.min(t, B(32))).p.clone().add(v(0, 0.02, 0)).lerp(shown(t), ramp(B(31), B(46), t)), { space: 'world', in: 14, out: 12 }).hand(B(18), 'L', 'apit', 10).hand(K(10), 'L', 'buka', 8); bottle.grab(B(32), K(2), 'L', { off: [0, 0.03, 0], ease: 6 });
for (const [side, sd] of [['L', 1], ['R', -1]] as const) {
  jack.pin(side, S(0), S(106), (t) => { const tug = Math.max(0, Math.sin((t - S(8)) * (0.24 + 0.1 * ramp(S(40), S(90), t)))); return jack.part('chest', t, [0.055 * sd + 0.012 * sd * tug, 0.02 - 0.015 * tug, 0.17 + 0.05 * tug] as V3); }, { space: 'world', in: 12, out: 9, by: 'pinch' }).hand(S(2), side, 'kait', 9);
  jack.hand(U(0), side, 'rata', 8, {});
}

/* ───────── Air di sekitarnya ───────── */
{
  const where = () => { const q = dive.at(IN).pelvis; return world(v(q.x, level(q.x, q.z), q.z)); };
  stage.add((set) => { let s: ReturnType<typeof waterEntry> | undefined; return (t) => { if (!s) { s = waterEntry(where(), v(0.2, -16.8, 0.5), 21); s.group.scale.setScalar(1.25); set.add(s.group); } s.update(t < WET ? (t - IN) / 24 : -1); }; });
  fx.ring(IN + 2, where, { r: 3.4, life: 3, foam: 0.7, alpha: 0.9 }).ring(IN + 8, where, { r: 2.3, life: 2.6, foam: 0.9, alpha: 0.9 }).ring(IN + 15, where, { r: 1.7, life: 2.4, foam: 0.8, alpha: 0.8 });
  const part = (name: Parameters<typeof jack.part>[0]) => (t: number) => jack.part(name, t);
  // Awan gelembung yang ikut terseret turun, lalu sisa udara dari bajunya, lalu napasnya.
  fx.bubbles(WET, WET + 9, part('pelvis'), { rate: 26, size: 0.034, spread: 0.5, down: 3.4, push: 2.2 }).bubbles(WET, WET + 16, part('chest'), { rate: 14, size: 0.026, spread: 0.36, down: 2.4, push: 1.6 }).bubbles(WET + 8, WET + 60, part('chest'), { rate: 2.2, size: 0.014, spread: 0.3 });
  const mouth = (t: number) => jack.part('head', t, [0, -0.07, 0.2]);
  fx.bubbles(at('di dalam air')(66), at('di dalam air')(74), mouth, { rate: 2, size: 0.013, spread: 0.03, push: 0.2 }).bubbles(S(20), S(27), mouth, { rate: 2, size: 0.014, spread: 0.03, push: 0.25 }).bubbles(S(54), S(66), mouth, { rate: 3, size: 0.016, spread: 0.04, push: 0.3 }).bubbles(S(86), S(108), mouth, { rate: 7, size: 0.026, spread: 0.05, push: 0.5 }).bubbles(U(30), U(72), mouth, { rate: 1.6, size: 0.014, spread: 0.04, push: 0.3 });
}
/* Koinnya berkilau di dasar. */
DOWN.y = bed(DOWN.x, DOWN.z) + 0.05;
coin.give(K(-0.5), S(-0.5), (t) => ({ p: world(DOWN), e: [-1.2 + 0.16 * Math.sin(t * 0.31), 0.4, 0.2], s: 2.4 }));
