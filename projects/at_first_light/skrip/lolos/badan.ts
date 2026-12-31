/**
 * Lolos · badan Jack sejak papannya hilang: satu simulasi yang berjalan terus, dari tergantung sampai lewat bibir air terjun. Yang ditulis
 * di sini ototnya dan jalurnya; berat, air, arus, dan talinya mengurus sisanya. Jamnya sendiri: selagi gambarnya di jembatan ia berhenti,
 * jadi yang terjadi di atas dan di bawah berjalan bersamaan, dan di antara dua gambar dia tidak pernah berpindah tempat.
 */
import * as T from 'three';
import { DIM } from 'rigmo/sim/dims';
import { frameOf, FreeBody, keyed, sway, type Attitude, type Water } from 'rigmo/sim/acting/freebody';
import { flat } from 'rigmo/sim/acting/moves';
import { note } from 'rigmo/sim/acting/moveList';
import { rail } from 'rigmo/sim/acting/rail';
import { across, bowled, climb, crawl, flutter, gusts, kickOnce, plunge, streamer, thrash, tread } from 'rigmo/sim/acting/swim';
import { BodyTake, takeFrame, type TakeFrame } from 'rigmo/sim/acting/take';
import { BANK, current, FORK, gust, HOLD_ROCK, stream } from './arus';
import { ground, LAST, openAt } from './bibir';
import { TIP } from './c_kacau';
import { ROPE } from '../jembatan/redrock';
import { SNAP, WAKE, WRITHE } from './e_pisau';
import { IN, OVER, WET } from './f_jatuh';
import { DIVE, FREE, GM, HAUL, LEE, LJ, ML, PECAH, REACH, SLIP, YANK } from './g_asap';
import { AGAIN, AR, CLUTCH, GONE, LB } from './h_arus';
import { AWAY, bed, jack, KNOT, level, LEVEL, LIP, ramp, show, v } from './panggung';

const HOLE = v(...KNOT), yawQ = (deg: number) => new T.Quaternion().setFromAxisAngle(v(0, 1, 0), (deg * Math.PI) / 180), at = (name: string) => show.find(name), of = (name: string) => at(name).f;
export const smooth = (keys: Array<[number, number]>) => { const k = keyed<'hy'>(keys.map(([t, hy]) => [t, { hy }])), q = { hy: 0 } as Attitude; return (t: number) => { k(t, q); return q.hy; }; };

/* ───────── Jam badannya ───────── */
/** Potongan jamnya: mulai frame film ini simulasinya ada di frame itu, dan maju sekian frame selama potongan itu. */
const D = of('diseret'), K = of('koin di dasar'), U = of('ke cahaya'), HP = of('dia masih hidup'), SV = of('salvo'), AS = of('asapnya'), KT = of('ke tepi'), UJ = of('ujung talinya'), LW = of('melawan'), BT = of('batu terakhir');
const segments = (() => {
  const out: Array<{ from: number; body: number; rate: number }> = []; let film = WET, body = WET - OVER;
  const run = (to: number, gain: number) => { out.push({ from: film, body, rate: gain / (to - film) }); body += gain; film = to; };
  run(K(0), K(0) - film); run(U(0), 8); run(HP(0), HP(0) - film); run(SV(0), 14); run(AS(0), AS(0) - film); run(LJ(0), 5); run(UJ(0), UJ(0) - film); run(AR(0), 12); run(LB(0), LB(0) - film); body -= AGAIN; run(LB(0) + 400, 400);
  return out;
})();
/** Frame film → frame simulasinya. */
export const clock = (f: number) => { if (f < WET) return f; let q = segments[0]; for (const s of segments) if (f >= s.from) q = s; return q.body + (f - q.from) * q.rate; };
const p = clock;

/* ───────── Sentakan arusnya, dan jalur yang dilaluinya ───────── */
const BEATS = [D(22), D(54), D(84), D(114), U(24), U(60), U(97), U(128), GM(34), GM(64), GM(92), SV(34), ML(16), ML(46), ML(92), LJ(6), LJ(26), LJ(48), LJ(72), LJ(96), LJ(116), LJ(138), KT(14), KT(42), KT(68), KT(94), KT(130), KT(156), AR(28), AR(58), AR(88), LW(16), LW(44), LW(74), LW(104), BT(8)].map((f) => p(f));
const kick = gusts(BEATS, { rise: 5, fall: 22 }), shove = gusts(BEATS, { rise: 8, fall: 34 });
gust.at = (f) => (f < WET ? 0 : kick(p(f)));
export const water = stream(kick, openAt);
const track = (keys: Array<[t: number, x: number, y: number, z: number]>) => { const [x, y, z] = [1, 2, 3].map((k) => rail(keys.map((q) => [q[0], q[k]]))); return (t: number) => v(x(t), y(t), z(t)); };
/** Dalamnya pinggulnya di bawah muka air. */
const S = LEVEL;
/** Tempat pinggulnya waktu talinya habis: sejauh panjang talinya dari sela itu, kepalanya duluan. */
const spent = () => { const x = -0.75, y = S - 2.95; return v(x, y, FORK.z + Math.sqrt(rope.long ** 2 - (x - FORK.x) ** 2 - (y - FORK.y) ** 2) - 0.5); };
let lane = (_t: number) => v(0, 0, 0);
const route = () => track([
  [IN + 14, -1.2, S - 4.0, 3.1], [IN + 40, -0.9, S - 4.2, 3.5], [p(D(70)), -0.1, S - 4.3, 4.0], [p(D(128)), -0.3, S - 4.1, 4.9], [p(U(0)), -0.3, S - 4.1, 5.1], [p(U(70)), -0.5, S - 2.9, 5.6], [p(U(128)), -0.6, S - 1.75, 6.1], [p(GM(PECAH)), -0.6, S - 0.7, 6.3],
  [p(GM(60)), -0.7, S - 0.7, 7.0], [p(GM(104)), -0.8, S - 0.7, 7.7], [p(SV(0)), -0.8, S - 0.7, 7.9], [p(DIVE), -0.8, S - 0.75, 8.2], [p(DIVE) + 10, -0.8, S - 0.6, 8.5], [p(DIVE) + 22, -0.75, S - 1.15, 8.95], [p(ML(0)), -0.72, S - 1.95, 9.45], [p(ML(20)), -0.7, S - 2.9, 10.25], [p(ML(50)), -0.72, S - 3.15, 11.45], [p(ML(88)), -0.75, S - 3.05, 12.55], [p(YANK), spent().x, spent().y, spent().z],
  [p(FREE), -0.75, S - 2.5, 13.6], [p(LJ(168)), -0.3, S - 2.9, 15.3], [p(KT(0)), -0.3, S - 2.9, 15.35], [p(KT(40)), -1.1, S - 2.6, 16.4], [p(KT(82)), -2.1, S - 2.25, 17.6], [p(REACH), BANK.x + 1.2, S - 1.85, BANK.z + 0.05],
  [p(KT(176)), -1.6, S - 1.6, 21.6], [p(AR(0)), -1.9, S - 1.3, 21.9], [p(AR(12)), -1.5, S - 1.1, 22.3], [p(AR(106)), 1.7, S - 1.15, 25.6], [p(LW(64)), 3.4, S - 1.3, 27.1], [p(LW(128)), 5.7, S - 1.35, 28.9], [p(CLUTCH) - 8, LAST.x + 0.66, S - 1.42, LAST.z - 0.35], [p(CLUTCH), LAST.x + 0.58, S - 1.45, LAST.z + 0.42], [p(CLUTCH) + 60, LAST.x + 0.8, S - 1.6, LIP + 3],
]);
/** Jalurnya, tersentak-sentak: tiap datang sentakan ia terbawa sejengkal, lalu merebutnya kembali sebagian. */
const way = (t: number) => { const k = shove(t); return lane(t).add(v(0.05 * k * Math.sin(t * 0.7), -0.1 * k, 0.34 * k)); };
const goes = (() => { const kept = new Map<number, T.Vector3>(); return (t: number) => { const k = Math.round(t * 10); let q = kept.get(k); if (!q) kept.set(k, (q = way(k / 10 + 0.5).sub(way(k / 10 - 0.5)).multiplyScalar(24))); return q; }; })();
/** Yang tertahan di tali atau di batu merasakan seluruh arusnya. Yang hanyut dibawa airnya: yang melewatinya cuma selisihnya, dan tiap sentakan. */
const stuck = (t: number) => t < IN + 24 || (t >= p(YANK) - 1 && t < p(FREE)) || (t >= p(REACH) && t < p(SLIP)) || t >= p(CLUTCH);
const past = (t: number) => 1.2 * (0.55 + 0.95 * kick(t));
const felt: Water = { level: water.level, flow: (q, t, out) => { water.flow(q, t, out); const most = stuck(t) ? 3.4 : Math.max(0.3, goes(t).z) + past(t); return out.z > most ? out.multiplyScalar(most / out.z) : out; } };
/** Dituntun di jalurnya melawan arus: yang dikoreksi letak pinggulnya, jadi lengan dan kakinya tetap terseret air. `on` = sumbu mana, sekuat apa. */
function steer(q: Attitude, b: FreeBody, t: number, on: readonly [number, number, number] = [1, 1, 1]) {
  const at = b.at('pelvis'), s = b.speed('pelvis'), to = way(t), go = goes(t), rel = stuck(t) ? Math.min(3.4, current(at.z)) - go.z : past(t), hold = -(3.1 * rel * Math.abs(rel) + 0.35 * rel) * 0.85;
  const pd = (c: 'x' | 'y' | 'z', k: number, d: number, most: number, plus = 0) => T.MathUtils.clamp(k * (to[c] - at[c]) + d * (go[c] - s[c]) + plus, -most, most);
  q.thrust.x += on[0] * pd('x', 11, 6, 9); q.thrust.y += on[1] * pd('y', 11, 6.5, 13); q.thrust.z += on[2] * pd('z', 13, 6.5, 24, hold);
}
/** Kepalanya ditahan `high` meter di atas (minus: di bawah) muka air, tanpa terpental. */
function bob(q: Attitude, b: FreeBody, high: number, k = 1) { const h = b.at('head'), y = level(h.x, Math.min(h.z, LIP)) + high; q.thrust.y += T.MathUtils.clamp((16 * (y - h.y) - 6 * b.speed('head').y) * k, -9, 15); }

/* ───────── Tergantung ───────── */
jack.pose(TIP - 0.5, { ...flat, twist: 0, side: 0, bend: 0, lean: 0 }, 1, 'cut');
const start = frameOf(jack, TIP - 0.01), neck0 = start.pelvis.clone().add(v(0, DIM.torsoLen, 0).applyQuaternion(start.torso)), LONG = HOLE.distanceTo(neck0) + 0.2;
/** Panjang talinya dari ujung yang dipotong sampai lehernya. Diukur begitu untai terakhirnya putus. */
export const rope = { long: 9 };
/** Tempat tangan kirinya di talinya sesudah tersentak: sekian meter di depan lehernya, ke arah selanya. */
export const GRIP_AT = 0.52;
const grip = v(0, 0, 0);
/** Titik itu, diukur dari letak lehernya sesaat sebelum tangannya sampai. */
export const handAt = () => grip.clone();
const ROCK = v(-3.36, -16.03, 18.82);
/** Jarinya meluncur di batu itu sampai habis. */
export const slide = { bank: (f: number) => ROCK.clone().add(v(0.12, -0.06, 0.24).multiplyScalar(ramp(REACH + 7, SLIP, f))), last: (f: number) => LAST.clone().add(v(0.05, -0.08, 0.28).multiplyScalar(ramp(CLUTCH + 9, GONE, f))) };
/** Frame simulasi → frame film, di potongan yang jamnya berjalan biasa. */
const film = (t: number, from: number) => from + (t - p(from));
export const body = new FreeBody({
  water: felt, solid: ground, drag: 2.4, calm: 0.5, ties: [
    { joint: 'neck', to: (t) => (t < SNAP ? HOLE : t >= p(YANK) - 1 && t < p(LEE) ? FORK : null), length: (t) => (t < SNAP ? LONG : rope.long), ease: 5 },
    // Tangan kirinya di talinya dan di batu terakhir, jadi badannya berputar menghadap ke timur. Tangan kanannya di batu tepi.
    { joint: 'L', to: (t) => (t >= p(HAUL) - 6 && t < p(FREE) ? handAt() : t >= p(CLUTCH) - 11 && t < p(GONE) ? slide.last(film(t, CLUTCH)) : null), length: 0.035, ease: 11 },
    { joint: 'R', to: (t) => (t >= p(REACH) - 9 && t < p(SLIP) ? slide.bank(film(t, REACH)) : null), length: 0.035, ease: 9 },
  ],
}).stand(start);
const M = of('mati'), DS = of('disuruh'), TP = of('pisaunya menempel'), PG = of('memotong'), N = of('satu helai');
const turning = smooth([[TIP, 180], [TIP + 40, 196], [M(40), 168], [M(120), 188], [M(236), 172], [DS(90), 182], [TP(0), 176], [PG(60), 190], [PG(178), 170], [N(20), 192], [N(56), 214], [N(92), 250], [WRITHE, 252], [SNAP - 40, 226], [SNAP, 238]]);
const hung = body.record(TIP, SNAP - TIP, (t, q) => {
  const u = t - TIP, tired = ramp(TIP + 34, M(12), t), wild = ramp(WRITHE - 2, WRITHE + 10, t);
  q.L = [0.1, -0.78, -0.52]; q.R = [0.02, 0.2, 0.42]; q.arms = 7 - 4 * tired; q.neck = 13 - 5 * ramp(M(20), M(62), t); q.hp = 8 - 22 * ramp(M(24), M(80), t);
  // Kepalanya terkulai menjauhi kepalan yang menahan talinya: dari jembatan yang kelihatan cuma kepala yang jatuh.
  q.hr = -7 + 25 * ramp(M(24), M(80), t); q.look = null; q.thrust.set(0, 0, 0);
  q.wind = { yaw: turning(t) + 3 * sway(t, 7, 0.09) + 16 * wild * Math.sin((t - WRITHE) * 0.21), rate: 60 + 160 * wild };
  q.LF = [0.04, -0.98, 0.04]; q.RF = [0.05, -0.97, 0.02]; q.toes = 62; q.legs = 1.5;
  if (u < 5) q.legs = 7; else if (t < M(6)) thrash(t, q, 1 - 0.7 * tired);
  kickOnce(t, q, M(16), 1); kickOnce(t, q, M(38), 0.75);
  // Sesudah itu pura-pura mati: ototnya hanya cukup untuk tidak terpuntir.
  if (t > M(60)) { q.legs = 1.5; q.arms = 3; }
  // Di helai terakhir kepalanya terangkat, ke arah orang yang memegang pisau. Lalu napasnya habis.
  if (t > WAKE - 4) { const up = ramp(WAKE - 4, WAKE + 10, t); q.look = v(-1.4, 1.5, -0.4); q.neck = 8 + 5 * up; q.hr = 18 - 12 * up; q.arms = 3 + 5 * up; }
  if (wild > 0) {
    // Meronta: kakinya mencari pijakan, dan tiap tendangan mengangkat badannya sedikit lalu menjatuhkannya lagi ke talinya.
    thrash(t * 1.12, q, 0.45 + 0.85 * wild); q.legs = 3 + 9 * wild; q.arms = 8 + 6 * wild; q.neck = 13; q.L = [0.16, -0.7, -0.5 + 0.12 * Math.sin(t * 0.7)]; // Untainya putus waktu badannya jatuh kembali ke talinya, bukan selagi terangkat.
    const beat = (t - SNAP) * 0.42 + 5.1; q.thrust.y = 8.2 * wild * Math.max(0, Math.sin(beat)) ** 1.5; q.thrust.z = 1.5 * wild * Math.sin(beat + 1);
  }
});
jack.perform(hung, { in: 1, out: 0, arms: [0, 0], limbs: 0, limp: { until: SNAP + 1, out: 1 } }); note(jack, TIP, 'tergantung di tali', 'kepalannya di dalam jerat, menendang, lalu diam'); note(jack, WRITHE, 'tergantung di tali', 'napasnya habis, meronta');
/** Kepalan kanannya di antara tali dan leher, dari sebelum papannya jatuh. */
export const fist = (t: number) => jack.part('chest', t, [-0.092, 0.058, 0.15]);
jack.pose(TIP - 6, { R: [0.1, 0.12, 0.42], re: -34 }, 7, 'snap').hand(TIP - 6, 'R', 'kepal', 5, { flex: 20 });
jack.look(M(50), 'tenang', 10, { eyeOpen: 0.45, lidL: 0.62, lidR: 0.62 }); jack.hands[1].ch.flex.buzz(WAKE - 8, SNAP, 2.6, 11, 4); jack.hands[1].ch.dev.buzz(WAKE - 8, SNAP, 1.8, 9, 6);

/* ───────── Jatuh, dan semua yang di dalam air ───────── */
const first = [...ROPE.path.slice(1), body.at('neck').add(v(0, 0.09, 0))], spans = first.slice(1).map((q, i) => q.distanceTo(first[i]));
rope.long = spans.reduce((a, b) => a + b, 0); lane = route(); body.o.quick = 7;
/** Letak talinya waktu putus: 0 = ujung yang dipotong, 1 = leher. */
export const laid = (u: number) => { let d = u * rope.long; for (let i = 0; i < spans.length; i++) { if (d <= spans[i] || i === spans.length - 1) return first[i].clone().lerp(first[i + 1], Math.min(1, d / spans[i])); d -= spans[i]; } return first[0].clone(); };
const arms = keyed<'L' | 'R'>([[SNAP, { L: [0.3, -0.7, -0.4], R: [0.1, 0.2, 0.42] }], [SNAP + 10, { L: [0.72, 0.3, 0.3], R: [0.62, 0.42, 0.35] }], [SNAP + 26, { L: [0.6, 0.62, 0.2], R: [0.7, 0.4, 0.4] }], [IN - 2, { L: [0.22, 0.9, 0.2], R: [0.2, 0.88, 0.25] }]]);
/** Hadapnya di air: ke hulu waktu ia melawan, ke jembatan waktu ia mencari mereka, ke tepi, lalu ke bibirnya. */
const facing = smooth([[p(D(70)), 190], [p(D(100)), 132], [p(D(128)), 122], [p(U(0)), 120], [p(U(142)), 98], [p(GM(PECAH)), 96], [p(GM(40)), 70], [p(GM(64)), 120], [p(GM(104)), 168], [p(DIVE) - 2, 166], [p(DIVE) + 14, 36], [p(ML(24)), 12], [p(YANK) + 5, 6], [p(YANK) + 32, 146], [p(HAUL) + 20, 138], [p(FREE), 132], [p(FREE) + 30, 200], [p(KT(0)), 262], [p(REACH), 262], [p(SLIP), 262], [p(KT(170)), 320], [p(AR(0)), 340], [p(AR(20)), 372], [p(AR(74)), 366], [p(AR(106)), 392], [p(LW(6)), 510], [p(LW(16)), 540], [p(LW(128)), 530], [p(GONE), 448], [p(GONE) + 60, 420]]);
const surface = (q: Attitude, b: FreeBody, t: number, high: number) => { bob(q, b, high + 0.05 * Math.sin(t * 0.21) - 0.1 * shove(t)); steer(q, b, t, [1, 0, 1]); };
const END = p(LB(0)) + 50;
/** Letak dan sikapnya di tiap frame simulasi, dari untai terakhir putus. */
const swim = body.record(SNAP, END - SNAP, (t, q, b) => {
  const u = t - IN, h = b.at('head'), w = kick(t), rot = facing(t);
  q.look = null; q.to = null; q.hr = 0; q.hy = 0; q.hp = 0; q.le = q.re = 0; q.lock = 0; q.wind = null; q.face = null; q.turn = 0; q.upright = 0; q.tip = [0, 6]; q.thrust.set(0, 0, 0); q.air = 1; q.neck = 12; q.arms = 9; q.legs = 9; q.toes = 60;
  if (u < 0) {
    // Tidak ada yang bisa dilakukan selain mencari pijakan. Kakinya baru rapat menjelang air.
    arms(t, q); q.LF = [0.08, -0.86, 0.26 + 0.12 * Math.sin(t * 0.5)]; q.RF = [0.08, -0.88, 0.06 - 0.12 * Math.sin(t * 0.5)]; q.toes = 58; q.hp = -16;
    const near = ramp(IN - 13, IN - 5, t); if (near > 0) { q.LF = [0.03, -0.86 - 0.13 * near, 0.26 * (1 - near) + 0.02]; q.RF = [0.03, -0.88 - 0.11 * near, 0.02]; q.legs = 9 + 12 * near; q.toes = 58 + 20 * near; q.lock = near; }
    q.face = yawQ(246 - 40 * ramp(SNAP, IN, t)); q.turn = 3.4; return;
  }
  if (t < p(U(0))) {
    // Lurus menembus air. Lalu arusnya menggulingkan dia ke belakang, sekali putar, sebelum ia menemukan mana atasnya.
    if (u < 13) { q.lock = 1 - ramp(IN + 8, IN + 13, t); q.L = [0.24, 0.86, 0.2]; q.R = [0.22, 0.84, 0.25]; q.LF = [0.03, -0.99, 0.02]; q.RF = [0.03, -0.99, 0.02]; q.legs = 40 - 30 * ramp(IN + 6, IN + 13, t); q.toes = 80; q.face = yawQ(206); q.turn = 2.4; return; }
    const roll = (u - 13) / 58;
    if (roll < 1) { bowled(roll, q, { yaw: 206, turns: 1, roll: 34 }); const k = ramp(IN + 24, IN + 48, t); steer(q, b, t, [Math.max(0.5, 0.8 * k), 0.7 * k, 0.6 * k]); return; }
    const up = ramp(IN + 71, IN + 88, t); tread(t, q, { hard: 0.8, low: 0.1 }); q.upright = 1.4 * up; q.wind = { yaw: rot, rate: 110 }; q.tip = [-20 * w, 8 - 24 * w]; steer(q, b, t);
    // Kedua tangannya di jerat itu, dua kali tarikan. Talinya basah, dan arusnya tidak memberinya waktu.
    if (t > p(D(82))) { q.L = [0.02, 0.28, 0.42]; q.R = [0.02, 0.28, 0.42]; q.arms = 12; flutter(t, q, { rate: 1.5, wide: 0.32, bend: 0.14 }); q.hp = 10 + 8 * Math.sin(t * 0.24); }
    if (t > p(D(116))) { q.look = h.clone().add(v(0.1, 2, 0.4)); q.hp = 0; }
    return;
  }
  if (t < p(GM(PECAH))) {
    // Ke cahaya. Tiap dayungan mengangkatnya, tiap sentakan merebahkannya ke hilir lagi.
    climb(t, q, b, { hard: 0.95, every: 27 }); q.thrust.multiplyScalar(0.35); q.upright = 1.3; q.wind = { yaw: rot, rate: 90 }; q.tip = [-26 * w, 10 - 26 * w]; q.look = h.clone().add(v(0.1, 2.2, 0.35)); if (w > 0.4) { q.L = [0.78, 0.36 - 0.3 * w, 0.2]; q.arms = 6; }
    steer(q, b, t); const reach = ramp(p(U(118)), p(U(136)), t); if (reach > 0) { q.R = [0.1, 0.97, 0.16]; q.arms = 11; } if (t > p(GM(4))) q.thrust.y += 9 * ramp(p(GM(4)), p(GM(PECAH)), t);
    return;
  }
  if (t < p(DIVE)) {
    // Terlempar keluar sampai ketiak, ombaknya menutup mukanya, minum air, baru bisa melihat mereka.
    const n = t - p(GM(PECAH)); tread(t, q, { hard: n < 60 ? 1.6 : 1.3 }); if (n < 12) { q.L = [0.6, 0.5, 0.42]; q.R = [0.3, 0.86, 0.3]; } q.hp = n < 40 ? 30 * (1 - ramp(18, 40, n)) : 0; if (n > 44 && n < 66) q.hp = -14; q.upright = 1.3; q.wind = { yaw: rot, rate: 130 }; q.tip = [-12 * w, 8 - 16 * w];
    if (t > p(GM(74))) q.look = v(-4, 1.4, -0.4); surface(q, b, t, n < 5 ? 0.4 : n < 26 ? 0.4 - 0.42 * ramp(5, 24, n) : n < 46 ? -0.02 + 0.2 * ramp(30, 42, n) : 0.18); if (n < 4) q.thrust.y = 14; return;
  }
  if (t < p(YANK) - 1) {
    // Membelakangi laras-laras itu dan menukik kepala duluan, dalam, lalu mendatar. Tiap peluru yang lewat membelokkan dia.
    const near = [8, 25].map((n) => ramp(p(ML(n)) - 1, p(ML(n)) + 3, t) * (1 - ramp(p(ML(n)) + 8, p(ML(n)) + 24, t))); plunge(t - p(DIVE), q, b, { yaw: rot + 14 * (near[0] - near[1]), steep: 134, flat: 84, down: 40, roll: 24 * (near[1] - near[0]) + 7 * Math.sin(t * 0.19), hard: 1.2 }); q.thrust.multiplyScalar(0.13);
    if (near[0] > 0) q.R = [0.2, 0.5 + 0.3 * near[0], 0.62]; if (near[1] > 0) q.L = [0.2, 0.5 + 0.3 * near[1], 0.62];
    q.look = h.clone().add(v(0.3, -0.35 + 0.3 * ramp(p(ML(26)), p(ML(50)), t), 2)); steer(q, b, t); return;
  }
  if (t < p(LEE)) {
    // Tersentak di lehernya. Lehernya berhenti, badannya tidak: kakinya terayun lewat bawahnya ke hilir, dan ia terbentang di arus seperti bendera.
    const n = t - p(YANK), s = t * 0.27, pull = p(HAUL), tries = Math.max(ramp(pull, pull + 14, t) * (1 - ramp(pull + 16, pull + 22, t)), ramp(pull + 26, pull + 44, t)); q.air = 0.5;
    q.upright = 1.6 * ramp(2, 10, n); streamer(q, b, FORK.clone().sub(b.at('neck')), 64 - 8 * tries, [9 * Math.sin(t * 0.17), -8 * w * ramp(10, 24, n)]); q.wind = n < 8 ? null : { yaw: rot, rate: 210 }; q.LF = [0.1, -0.93, 0.02 + 0.26 * Math.sin(s)]; q.RF = [0.1, -0.93, -0.04 - 0.26 * Math.sin(s)]; q.legs = 5; q.toes = 74;
    if (n < 11) { q.L = [0.5, 0.62, 0.4]; q.R = [0.55, 0.5, 0.5]; q.arms = 4.5; q.neck = 5; } else { q.R = [0.08, 0.36, 0.5]; q.L = [0.1, 0.7 - 0.34 * tries, 0.62 - 0.1 * tries]; q.arms = 13; q.look = FORK.clone(); }
    // Badannya ditarik maju dengan satu tangan. Yang pertama tidak cukup.
    if (t < p(HAUL) - 6) grip.copy(FORK).addScaledVector(b.at('neck').sub(FORK).normalize(), rope.long - GRIP_AT);
    q.thrust.set(0.4 * Math.sin(t * 0.21), 0.6 + 1.2 * Math.sin(t * 0.13), -16 * tries); return;
  }
  if (t < p(FREE)) {
    // Tergantung di satu tangan. Dengan tangan satunya jerat itu diangkat lewat mukanya, dagunya ditekuk ke dadanya.
    const s = t * 0.27; q.air = 0.4; q.upright = 1.6; q.tip = [6 * Math.sin(t * 0.17) - 6 * w, 54]; q.wind = { yaw: rot, rate: 120 }; q.LF = [0.1, -0.92, 0.04 + 0.24 * Math.sin(s)]; q.RF = [0.1, -0.92, -0.04 - 0.24 * Math.sin(s)]; q.legs = 5; q.toes = 74;
    q.L = [0.08, 0.42, 0.55]; q.R = [0.24, 0.42, 0.42]; q.arms = 15; q.look = FORK.clone().add(v(0.8, -0.6, 0)); q.thrust.set(0, 0.8, -13); return;
  }
  if (t < p(KT(0))) {
    // Lepas. Arusnya langsung mengambilnya: terguling mundur, menjauh dari tali itu.
    const roll = (t - p(FREE)) / 48; bowled(Math.min(1, roll), q, { yaw: 180, turns: 1, roll: -30 }); if (roll > 1) { q.face = null; q.turn = 0; q.upright = 1.2; q.wind = { yaw: rot, rate: 200 }; tread(t, q, { hard: 0.8 }); }
    steer(q, b, t, [0.7, 0.7, 0.7 * ramp(p(FREE) + 4, p(FREE) + 24, t)]); return;
  }
  if (t < p(KT(176))) {
    if (t < p(REACH) - 8) { across(t, q, b, { way: rot, lean: 58 - 22 * w, hard: 1.1 - 0.35 * ramp(p(KT(70)), p(REACH), t), every: 24 }); q.thrust.multiplyScalar(0.3); q.tip[0] = 20 * w; q.look = v(BANK.x - 1, HOLD_ROCK.y + 0.9, BANK.z); q.hp = 0; q.air = 0.7; steer(q, b, t); return; }
    if (t < p(SLIP)) { const got = ramp(p(REACH) - 8, p(REACH), t); q.upright = 1.2; q.wind = { yaw: rot, rate: 120 }; q.tip = [26 * got, 46]; q.R = [0.16, 0.62, 0.72]; q.L = [0.4, 0.1 + 0.2 * Math.sin(t * 0.4), 0.7]; q.arms = 14; flutter(t, q, { rate: 2.2, wide: 0.34, bend: 0.1 }); q.look = v(HOLD_ROCK.x, HOLD_ROCK.y + 0.5, HOLD_ROCK.z); steer(q, b, t, [1, 1, 1 - got]); return; }
    // Jarinya habis. Tepi itu sudah lewat.
    const n = t - p(SLIP); if (n < 40) { bowled(n / 40, q, { yaw: 262, turns: 0.22, roll: 54 }); q.L = [0.5, 0.2, 0.75]; q.R = [0.3, 0.6, 0.7]; q.arms = 8; q.neck = 5; if (n < 28) q.look = v(HOLD_ROCK.x, HOLD_ROCK.y + 0.5, HOLD_ROCK.z); } else { tread(t, q, { hard: 1 }); q.upright = 1.4; q.wind = { yaw: rot, rate: 160 }; }
    steer(q, b, t, [0.8, 0.8, 0.5 + 0.5 * ramp(p(SLIP), p(SLIP) + 30, t)]); return;
  }
  if (t < p(LW(0)) - 4) {
    // Muncul lagi, terengah. Lalu ia mendengarnya, dan tangannya berhenti.
    const n = t - p(AR(0)), frozen = ramp(p(AR(56)), p(AR(64)), t) * (1 - ramp(p(AR(90)), p(AR(98)), t)); q.upright = 1.2; q.wind = { yaw: rot, rate: 220 }; q.tip = [-10 * w, 8 - 12 * w];
    if (n < 9) { q.L = [0.3, 0.9, 0.2]; q.R = [0.2, 0.95, 0.2]; q.look = h.clone().add(v(0, 2, 0.5)); steer(q, b, t, [1, 0, 1]); q.thrust.y += 7; bob(q, b, 0.22, 0.7 * ramp(p(AR(-4)), p(AR(9)), t)); return; }
    tread(t, q, { hard: 1.35 }); q.L[1] -= 0.2 * frozen; q.R[1] -= 0.2 * frozen; q.arms *= 1 - 0.55 * frozen; surface(q, b, t, 0.17); if (t > p(AR(18)) && t < p(AR(44))) q.hy = 38 * Math.sin((t - p(AR(18))) * 0.13); if (t > p(AR(50))) q.look = v(6, -14.6, 60); return;
  }
  if (t < p(LW(128)) - 2) {
    // Berbalik dan berenang sekuat sisa tenaganya. Sungainya lebih kuat.
    const tired = ramp(p(LW(76)), p(LW(124)), t); crawl(t, q, b, { rate: 1.2 - 0.35 * tired, hard: 1.15 - 0.45 * tired }); q.thrust.multiplyScalar(0.2); q.upright = 1.3; q.wind = { yaw: rot, rate: 240 }; q.tip = [6 * Math.sin(t * 0.3) - 10 * w, 58 - 16 * tired - 16 * w]; q.look = h.clone().add(v(0.4, 0.45, -3)); surface(q, b, t, 0.11 - 0.05 * tired); return;
  }
  if (t < p(GONE)) {
    // Batu terakhir. Satu tangan menahan seluruh sungai.
    const got = ramp(p(CLUTCH) - 11, p(CLUTCH), t); q.upright = 1.2 + 1.4 * got; q.wind = { yaw: 510 - 62 * got, rate: 220 };
    // Lengannya terentang ke samping, bukan ke atas: kepalanya lebih lebar dari bahunya. Jadi badannya ditahannya setegak mungkin, dan cuma kakinya yang terseret.
    streamer(q, b, LAST.clone().sub(b.at('neck')), 48 - 22 * got, [7 * Math.sin(t * 0.33), 0]); q.L = [0.92, 0.2, 0.22]; q.R = [0.36, 0.55 + 0.25 * Math.sin(t * 0.5), 0.55]; q.arms = 15; flutter(t, q, { rate: 2.6, wide: 0.3, bend: 0.04 });
    // Sekali ia melihat ke belakang, ke sungai yang membawanya.
    q.look = LAST.clone().add(v(3, 0.75, -0.7).multiplyScalar(ramp(p(CLUTCH) + 5, p(CLUTCH) + 13, t))); bob(q, b, 0.12); steer(q, b, t, [1 - 0.7 * got, 0, 1 - got]); return;
  }
  // Lepas, dan lewat bibirnya bersama airnya. Tangannya masih terulur ke batu itu.
  const n = t - p(GONE); q.R = [0.6, 0.66, 0.4]; q.L = [0.2, 0.7, 0.72]; q.arms = 7; q.LF = [0.12, -0.9, 0.24 + 0.14 * Math.sin(t * 0.5)]; q.RF = [0.12, -0.88, 0.02 - 0.14 * Math.sin(t * 0.5)]; q.legs = 6; q.toes = 55; q.upright = 0.8 * (1 - ramp(6, 22, n)); q.tip = [12, 40 - 70 * ramp(0, 20, n)]; q.look = n < 24 ? LAST.clone() : null; if (b.at('pelvis').z < LIP - 0.5) bob(q, b, 0.05, 0.5);
});
/** Badannya di frame simulasi `t`. */
export const bodyAt = (t: number, out?: TakeFrame) => swim.at(t, out ?? takeFrame());

/* ───────── Jadi rekaman film, satu per potongan jamnya ───────── */
{
  const cuts = [SNAP, WET, U(0), SV(0), LJ(0), AR(0), LB(0), LB(0) + 48], q = takeFrame();
  for (let i = 0; i + 1 < cuts.length; i++) { const a = cuts[i], b = cuts[i + 1], last = i + 2 === cuts.length, take = new BodyTake(a, 1); for (let f = a; f <= b + (last ? 0 : 3); f++) take.push(swim.at(f < b || last ? p(f) : p(b - 1) + (f - b + 1), q)); jack.perform(take, { in: 0, out: 0, limbs: i ? 0 : 5, limp: { until: 1e7, out: 1 } }); }
  jack.pose(LB(0) + 49, { x: AWAY }, 1, 'cut');
}
jack.gaze(SNAP + 2, null, 0, 4); jack.hand(SNAP + 3, 'A', 'buka', 5).hand(IN, 'A', 'longgar', 4).hand(D(30), 'A', 'buka', 10);
note(jack, SNAP, 'jatuh ke air', 'lima belas meter, kaki duluan, talinya di belakang'); note(jack, D(12), 'terguling dibawa arus', 'sekali putar ke belakang'); note(jack, U(0), 'berenang ke atas', 'dayungan dua tangan, terdorong tiap sentakan'); note(jack, GM(0), 'menginjak air', 'baru muncul, kehabisan napas');
note(jack, DIVE, 'menyelam', 'kepala duluan, menjauh dari peluru, lalu mendatar'); note(jack, YANK, 'tertahan di tali', 'lehernya, badannya terbentang di arus'); note(jack, HAUL, 'menarik badan di tali', 'satu tangan, yang pertama gagal'); note(jack, FREE, 'terguling dibawa arus', 'jeratnya lepas, mundur menjauh dari talinya');
note(jack, KT(0), 'berenang ke tepi', 'sekuat tenaga menyeberangi arus'); note(jack, REACH, 'menyambar pegangan di arus', 'batu di tepi, satu tangan, terlepas'); note(jack, LW(0), 'berenang gaya bebas', 'menjauh dari air terjun, kalah'); note(jack, CLUTCH, 'menyambar pegangan di arus', 'batu terakhir di bibirnya');

/** Tempat simpulnya di leher menurut badan simulasinya, ruang set. */
export const collar = (side = 32) => { const q = takeFrame(), a = (side * Math.PI) / 180, off = v(Math.sin(a) * 0.17, DIM.torsoLen + 0.09, -Math.cos(a) * 0.17); return (t: number) => { swim.at(t, q); return off.clone().applyQuaternion(q.torso).add(q.pelvis); }; };
/** Air tidak pernah menembus dasarnya. */
export const floorAt = (q: T.Vector3) => { const low = bed(q.x, Math.min(q.z, LIP - 0.05)) + 0.03; return q.y < low ? v(0, low - q.y, 0) : null; };
