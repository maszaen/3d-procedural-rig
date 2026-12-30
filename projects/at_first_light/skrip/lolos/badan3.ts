/**
 * Lolos · badan Jack dari muncul di hilir sampai lewat bibir air terjun. Sampai talinya tersentak ia terbawa arus di jalur yang ditulis di
 * sini; sesudahnya arus yang sebenarnya menariknya, dan talinya yang menahan.
 */
import * as T from 'three';
import type { Attitude, FreeBody, Water } from 'rigmo/sim/acting/freebody';
import type { V3 } from 'rigmo/sim/acting/human';
import { liftOff } from 'rigmo/sim/acting/escape';
import { note } from 'rigmo/sim/acting/moveList';
import { path } from 'rigmo/sim/acting/rail';
import { RopeRun } from 'rigmo/sim/acting/ropeRun';
import { crawl, hauling, tread } from 'rigmo/sim/acting/swim';
import { fx } from './air';
import { under } from './a_koin';
import { body, collar, lines, noose } from './badan';
import { spool, swimTake } from './badan2';
import { BodyTake, takeFrame } from 'rigmo/sim/acting/take';
import { DRAPED, EXIT, GAP, ground, rapids } from './bibir';
import { AR, JAM, LP, LW, SLIP, TH, YANK } from './h_arus';
import { DP, DROP, fist, FREE, GRAB, HAUL, HEAVE, LEE, LIFT, LJ, NG, RM } from './i_kapten';
import { AWAY, bed, inSet, jack, level, LIP, ramp, river, show, v, world } from './panggung';

const KO = show.find('airnya kosong').f, START = AR(-24), END = FREE + 64, FPS = 24;
/** Jalur pinggulnya selagi ia masih hanyut: makin dekat ke bibir, makin cepat. */
const lane = path([[START, [5.0, 0, 16.5]], [AR(0), [5.3, 0, 17.3]], [AR(112), [6.4, 0, 21.4]], [LW(70), [7.0, 0, 23.9]], [LW(138), [7.5, 0, 26.2]], [LP(62), [8.0, 0, 28.8]], [YANK, [8.7, 0, 30.6]], [YANK + 20, [9.2, 0, 32]]]);
const spotAt = (t: number) => v(...lane(t)), hips = v(0, 0, 0), RIDE_END = YANK - 3;
const ride: Water = {
  level: rapids.level,
  flow: (p, t, out) => { const a = spotAt(t - 0.5), b = spotAt(t + 0.5), s = t / FPS; out.set((b.x - a.x) * FPS + 1.8 * (b.x - hips.x) + 0.25 * Math.sin(s * 2.1 + p.z), 0.22 * Math.sin(s * 2.7 + p.x * 1.4), (b.z - a.z) * FPS + 1.8 * (b.z - hips.z) + 0.25 * Math.sin(s * 1.7 + p.x)); return out; },
};
/** Tinggi kepala dari muka air: ditahan, tanpa terpental. */
function bob(q: Attitude, b: FreeBody, high: number, k = 1) { const h = b.at('head'), y = level(h.x, Math.min(h.z, LIP)) + high; q.thrust.y += T.MathUtils.clamp((15 * (y - h.y) - 5.5 * b.speed('head').y) * k, -8, 14); }
/** Tali dari celah batu ke lehernya, lalu dari tinju kapten ke lehernya. */
const SHORT = 1.9, pull = hauling(HAUL, LEE, 3, 1.3, 0.34, 1);
const anchor = (t: number) => (t < GRAB + 2 ? EXIT.clone() : EXIT.clone().lerp(fist(t), ramp(GRAB + 2, GRAB + 16, t)));
const slackOf = (t: number) => SHORT + 0.12 * ramp(GRAB, HEAVE - 6, t);
/** Di balik batu: ia berdiri di dasar sungai, airnya sedada. */
const NOOK = v(10.06, 0, 29.44);
const floorAt = (x: number, z: number) => bed(x, Math.min(z, LIP - 0.1));

/** Kakinya terjepit di sela batu dasar selama ia berdiri di sana, jadi arusnya tidak menghanyutkannya. */
const foot = (joint: 'LF' | 'RF', side: number) => ({ joint, to: (t: number) => { if (cut || t < LEE - 14) return null; const x = NOOK.x + side, z = NOOK.z + 0.24 + 0.1 * Math.sign(side); return v(x, floorAt(x, z) + 0.07, z); }, length: (t: number) => 0.03 + 1.1 * (1 - ramp(LEE - 14, LEE + 6, t)) });

/* ───────── Sampai jeratnya lepas ───────── */
let cut = false;
Object.assign(body.o, { water: ride, solid: ground, ties: [{ joint: 'neck', to: (t: number) => (!cut && t >= RIDE_END ? anchor(t) : null), length: slackOf }, foot('LF', 0.13), foot('RF', -0.12)], calm: 0 });
{
  // Ia muncul dari dalam: badan yang sama, di tempat yang lebih jauh ke hilir.
  const at = spotAt(START), y = level(at.x, at.z) - 1.9, off = v(at.x, y, at.z).sub(body.at('pelvis'));
  const f = body.frame(); f.pelvis.add(off); body.stand(f, v(0.2, 1.2, 0.9));
}
const facing = path([[START, [20, 0, 0]], [AR(40), [10, 0, 0]], [AR(98), [6, 0, 0]], [AR(112), [40, 0, 0]], [LW(6), [150, 0, 0]], [LW(16), [180, 0, 0]], [LP(40), [184, 0, 0]], [TH(0), [170, 0, 0]], [YANK, [176, 0, 0]], [LJ(0), [160, 0, 0]], [END, [165, 0, 0]]]);
export const torrent = body.record(START, END - START, (t, q, b) => {
  hips.copy(b.at('pelvis')); b.o.water = t < RIDE_END ? ride : rapids;
  q.look = null; q.to = null; q.hr = 0; q.hy = 0; q.hp = 0; q.lock = 0; q.face = null; q.turn = 0; q.air = 1; q.upright = 1; q.tip = [0, 6]; q.wind = { yaw: facing(t)[0], rate: 220 }; q.thrust.set(0, 0, 0); q.neck = 12; q.le = q.re = 0;
  const p = b.at('head'), bank = v(9.4, -14.6, 60);
  if (t < AR(8)) { q.thrust.y = 4.5; q.L = [0.3, 0.9, 0.2]; q.R = [0.2, 0.95, 0.2]; q.LF = [0.06, -0.94, 0.12]; q.RF = [0.06, -0.96, -0.1]; q.arms = 10; q.legs = 9; q.look = p.clone().add(v(0, 2, 0.5)); bob(q, b, 0.2, 0.6 * ramp(AR(-6), AR(8), t)); return; }
  if (t < LW(-4)) {
    // Menginjak air, terengah. Lalu ia mendengarnya, dan tangannya berhenti.
    const frozen = ramp(AR(62), AR(70), t) * (1 - ramp(AR(94), AR(102), t)); tread(t, q, { hard: 1.2 }); q.L[1] -= 0.2 * frozen; q.R[1] -= 0.2 * frozen; q.arms *= 1 - 0.55 * frozen; bob(q, b, 0.15 + 0.03 * Math.sin(t * 0.2));
    if (t > AR(24) && t < AR(48)) q.hy = 38 * Math.sin((t - AR(24)) * 0.13); if (t > AR(56)) q.look = bank; return;
  }
  if (t < LP(0)) {
    // Berbalik dan berenang sekuat tenaga. Sungainya lebih kuat.
    const tired = ramp(LW(84), LW(134), t), k = 1.15 - 0.45 * tired; crawl(t, q, b, { rate: 1.15 - 0.35 * tired, hard: k }); q.thrust.multiplyScalar(0.22); q.tip = [5 * Math.sin(t * 0.3), 58 - 16 * tired]; bob(q, b, 0.1 - 0.05 * tired); q.look = p.clone().add(v(0.4, 0.45, -3)); return;
  }
  if (t < YANK) {
    // Lengan yang memegang gulungannya terulur, talinya habis meluncur. Badannya terseret mundur.
    const out = ramp(SLIP - 4, SLIP + 5, t); tread(t, q, { hard: 1.5 }); q.L = [0.34, 0.3 + 0.62 * out, 0.72 - 0.34 * out]; q.arms = 13; q.R = [0.5, 0.16 + 0.2 * Math.sin(t * 0.5), 0.62]; q.tip = [0, 34]; bob(q, b, 0.1); q.look = p.clone().add(v(0.6, 0.2, -3)); return;
  }
  if (t < HAUL) {
    // Tersentak di leher. Kakinya lewat bibir, tangannya mencari talinya.
    const u = t - YANK, drawn = ramp(HEAVE - 2, HEAVE + 8, t); q.upright = u < 5 ? 0 : 1.7 + 0.6 * drawn; q.tip = [0, 46 - 24 * drawn]; q.wind = u < 4 ? null : { yaw: 180, rate: 90 }; q.L = [0.1, 0.34, 0.8]; q.R = [0.1, 0.42, 0.78]; q.arms = 13;
    const s = t * 0.23; q.LF = [0.08, -0.9 + 0.06 * Math.sin(s), 0.2 + 0.24 * Math.sin(s)]; q.RF = [0.08, -0.9 - 0.06 * Math.sin(s), 0.14 - 0.24 * Math.sin(s)]; q.legs = 5; q.toes = 60; bob(q, b, 0.13, 0.8); q.look = t < DP(30) ? p.clone().add(v(0, 0.2, -2)) : v(9.9, -12.9, 28.2);
    // Menengok ke hilir: badannya dibuka ke samping dulu, baru kepalanya, lewat bahu.
    const open = ramp(RM(4), RM(24), t) * (1 - ramp(RM(86), RM(102), t)); if (open > 0) { q.wind = { yaw: 180 - 62 * open, rate: 120 }; q.look = v(9.9, -12.9, 28.2).lerp(p.clone().add(v(3.2, 0.75, 2.3)), ramp(0.15, 0.85, open)); }
    return;
  }
  if (t < LJ(0)) {
    // Sejengkal demi sejengkal ke balik batu, sampai kakinya menemukan dasar.
    const u = pull.gone(t) / 1.3, stand = ramp(0.55, 1, u); q.to = v(9.25, -14.98, 30.95).lerp(v(NOOK.x, floorAt(NOOK.x, NOOK.z) + 0.93, NOOK.z), u); q.pull = 5; q.most = 60; q.tip = [0, 22 - 13 * stand]; q.upright = 2.3 + 0.3 * stand; q.wind = { yaw: 180 - 18 * stand, rate: 120 };
    q.L = [0.12, 0.2, 0.7]; q.R = [0.12, 0.2, 0.7]; q.arms = 12; q.LF = [0.12, -0.96, 0.05 + 0.1 * (1 - stand)]; q.RF = [0.12, -0.96, -0.05]; q.legs = 10; q.toes = 10; q.look = v(9.9, -12.9, 28.2); if (stand < 0.4) bob(q, b, 0.14, 0.5); return;
  }
  // Berdiri dengan air sedada. Kedua tangannya di jerat itu.
  const gone = t - FREE; cut = gone >= 0;
  if (gone < 0) { q.to = v(NOOK.x, floorAt(NOOK.x, NOOK.z) + 0.93, NOOK.z); q.pull = 5; q.most = 60; q.upright = 2.6; q.tip = [0, 7 - 9 * ramp(FREE - 12, FREE, t)]; q.wind = { yaw: 162, rate: 60 }; q.LF = [0.12, -0.96, 0.05]; q.RF = [0.12, -0.96, -0.05]; q.legs = 10; q.toes = 10; q.arms = 11; q.L = [0.2, 0.3, 0.5]; q.R = [0.2, 0.3, 0.5]; q.look = v(9.9, -12.9, 28.2); return; }
  // Lepas. Ia merebahkan diri ke arus, tangannya terbuka, matanya masih ke kapten.
  q.upright = 1 - ramp(4, 18, gone); q.tip = [0, -4 - 52 * ramp(0, 13, gone)]; q.wind = null; q.L = [0.8, 0.28, 0.32]; q.R = [0.8, 0.28, 0.32]; q.arms = 6; q.LF = [0.1, -0.94, 0.16]; q.RF = [0.1, -0.92, 0.26]; q.legs = 5; q.toes = 50; q.look = gone < 26 ? v(9.9, -12.9, 28.2) : null; q.neck = 9;
  if (gone < 16) q.thrust.set(-2.2, 0.8, 15 * (1 - gone / 22)); if (b.at('pelvis').z < LIP - 0.4) bob(q, b, 0.12, 0.6);
});
// Di antara tenggelam dan muncul lagi ia tidak terlihat: badannya diam di dasar.
const rest = new BodyTake(KO(40), 1), still = swimTake.at(KO(40), takeFrame()); for (let t = KO(40); t < START; t++) rest.push(still);
jack.perform(rest, { in: 0, out: 0, limbs: 0, limp: { until: 1e7, out: 1 } }).perform(torrent, { in: 0, out: 0, limbs: 0, limp: { until: 1e7, out: 1 } }).pose(END + 1, { x: AWAY }, 1, 'cut');
under.push([START - 10, AR(6), -0.8]); jack.hand(AR(4), 'A', 'longgar', 8).hand(LW(-4), 'A', 'rata', 8).hand(SLIP - 6, 'L', 'buka', 5).hand(LP(4), 'R', 'buka', 6);
note(jack, LW(0), 'berenang gaya bebas', 'melawan arus, kalah'); note(jack, YANK, 'tertahan di tali', 'lehernya, kakinya lewat bibir'); note(jack, HAUL, 'menarik badan di tali', 'satu tangan menarik, satu tangan menahan jeratnya'); note(jack, FREE, 'merebahkan diri ke arus', 'tangannya terbuka');

/* ───────── Talinya ───────── */
const LONG = 10.3, neck = collar(torrent), frames = (from: number, to: number, at: (f: number) => T.Vector3) => { let list: T.Vector3[] | null = null; return (f: number) => { list ??= Array.from({ length: to - from + 1 }, (_, i) => at(from + i)); const u = Math.min(to - from, Math.max(0, f - from)), i = Math.floor(u); return list[i].clone().lerp(list[Math.min(i + 1, to - from)], u - i); }; };
const wrist = frames(START, JAM + 2, (f) => inSet(jack.part('Lwrist', f)));
/** Yang terurai: 3 meter di belakang gulungannya, lalu semuanya sesudah gulungannya lepas. */
const paid = (t: number) => 3 + (LONG - 3) * ramp(SLIP, SLIP + 24, t), OFF = SLIP + 15;
/** Bagian tali yang tersangkut, 0 = ujung jauh, 1 = lehernya. */
const uExit = 1 - (SHORT + 0.02) / LONG, uGap = uExit - 0.98 / LONG, uTop = uGap - 0.95 / LONG, uTail = uTop - 0.7 / LONG, uFist = uExit - 0.1 / LONG;
/** Bagian itu hanyut dari tangannya ke celah batunya. */
const drift = (to: T.Vector3, from: number, till: number, lift = 0, off = GRAB + 10) => (t: number) => { if (t < from || t >= off) return null; const u = ramp(from, till, t), a = wrist(from), q = a.lerp(to, u); if (u < 1) q.y = Math.max(q.y, level(q.x, q.z) - 0.02) + lift * Math.sin(Math.PI * u); return q; };
/** Letak tangan kirinya di jerat yang masih di leher, ruang dada. Yang kanan bercermin. */
const HOLD: V3 = [0.112, 0, 0.196];
const lift = liftOff(jack, { hold: HOLD, start: LIFT, clear: LIFT + 30, out: LIFT + 44, letGo: FREE, side: 32, rope: (t) => { const p = rope3.at(Math.min(t, SWING)), n = p.length - 1; return { p: world(p[n]), away: p[n - 2].clone().sub(p[n]).normalize() }; } });
const near = frames(START, FREE, (f) => (f < LIFT ? neck(f) : inSet(lift.knot(f))));
const held = (t: number) => { if (t > FREE + 1) return null; const u = ramp(OFF, OFF + 9, t); return u < 1 ? wrist(t).lerp(near(t), u) : near(t); };
/** Bagian tali di tinju kapten. Sesudah jeratnya kosong ia menariknya naik, dua kali tarikan. */
const reel = (t: number) => uFist + (1 - 0.62 / LONG - uFist) * (0.55 * ramp(FREE + 26, FREE + 40, t) + 0.45 * ramp(FREE + 46, FREE + 60, t));
/** Jeratnya kosong di ujung talinya sampai kapten menjatuhkannya ke air. */
const SWING = DROP + 60;
export const rope3: RopeRun = new RopeRun({
  from: START, to: SWING, nodes: 62, length: paid, water: river, float: 0.6, air: 1.7,
  start: (u) => { const a = wrist(START), y = level(a.x, a.z); return v(a.x + 0.4 * (1 - u), T.MathUtils.lerp(y - 0.4, a.y, u), a.z + 2.6 * (1 - u)); },
  solid: (q, r) => ground(q, r * 0.6),
  pins: [
    { u: 1, at: held }, { u: uExit, at: drift(EXIT, SLIP + 14, JAM + 2) }, { u: uGap, at: drift(GAP, SLIP + 12, JAM) }, { u: uTop, at: drift(DRAPED, SLIP + 12, JAM + 6, 0.5) }, { u: uTail, at: drift(v(10.52, -14.46, 27.9), SLIP + 12, JAM + 8, 0.4, DROP) }, { u: uTail - 0.8 / LONG, at: drift(v(11.0, -14.95, 27.35), SLIP + 14, JAM + 10, 0.3, DROP) },
    { u: (t) => reel(t), at: (t) => (t >= GRAB && t < DROP ? fist(t) : null) }, { u: (t) => reel(t) - 0.012, at: (t) => (t >= GRAB + 10 && t < DROP ? fist(t).add(v(0.05, -0.08, -0.05)) : null) },
  ],
});
/** Tali basah tidak menekuk setajam pisau: sudutnya dibulatkan selagi belum ada tangan yang memegangnya. */
const supple = (p: T.Vector3[], k: number) => { let q = p; for (let n = 0; n < 4 && k > 0; n++) q = q.map((a, i) => (i < 1 || i > q.length - 5 ? a : a.clone().lerp(q[i - 1].clone().add(q[i + 1]).multiplyScalar(0.5), 0.5 * k))); return q; };
lines.push({ from: START, at: (t) => {
  const f = Math.min(t, SWING), pts = supple(rope3.at(f), 1 - ramp(GRAB - 14, GRAB - 4, f)), loose = ramp(OFF, OFF + 9, f), last = pts[pts.length - 1];
  if (f >= FREE) return pts.map((q) => world(q));
  if (loose >= 1) return pts.slice(0, -1).map((q) => world(q));
  // Kendur dari gulungannya ke simpul di lehernya.
  const n = neck(f), low = last.clone().lerp(n, 0.5).add(v(0, -0.12, 0.05)); return [...pts, last.clone().lerp(n, 0.25).lerp(low, 0.6), low].map((q, i) => (i < pts.length - 1 ? q : q.lerp(pts[pts.length - 2], 0.0))).map((q) => world(q));
} });
noose.o.off = (t) => lift.off(t);
noose.o.held = { L: HOLD, R: [-HOLD[0], HOLD[1], HOLD[2]], on: (t) => [ramp(HAUL - 6, HAUL + 6, t), Math.max(ramp(HEAVE + 3, HEAVE + 18, t) * (1 - ramp(HAUL - 2, HAUL + 6, t)), ramp(NG(16), NG(30), t))] };
const before = spool.much; spool.much = (t) => (t < START ? before(t) : 1 - ramp(SLIP - 1, SLIP + 17, t)); spool.slip = (t) => ramp(SLIP - 1, SLIP + 15, t);

/* ───────── Tangannya di tali ───────── */
{
  /** Titik di tali yang menegang di depannya: `far` meter dari lehernya ke arah kapten. */
  const along = (t: number, far: number) => rope3.spot(1 - far / LONG, t), dir = (t: number) => { const a = along(t, 0.2), b = along(t, 0.6); return b.sub(a).normalize(); };
  const TAKE = YANK + 20, loop = (sd: number) => (t: number) => jack.part('chest', t, [HOLD[0] * sd, HOLD[1], HOLD[2]] as V3);
  jack.pin('R', TAKE, HEAVE + 6, (t) => world(along(t, 0.44)), { space: 'world', in: 9, out: 7, along: dir }).pin('L', TAKE + 7, HAUL + 8, (t) => world(along(t, 0.3)), { space: 'world', in: 9, out: 1, along: dir }).hand(TAKE, 'A', 'genggam', 7);
  // Sentakan itu melepas tangan kanannya: ia menahan jeratnya, dan tangan kirinya yang bertahan di tali. Waktu menarik badannya sendiri keduanya bertukar.
  jack.hand(HEAVE, 'R', 'buka', 4).pin('R', HEAVE + 3, HAUL + 6, loop(-1), { space: 'world', in: 15, out: 8 }).hand(HEAVE + 12, 'R', 'genggam', 8).hand(HAUL - 4, 'R', 'genggam', 6);
  jack.pin('R', HAUL - 12, LEE + 20, (t) => world(along(t, 0.16 + pull.hand(t, 1)).add(v(0, 0.09 * pull.lift(t, 1), 0))), { space: 'world', in: 21, out: 18, along: dir });
  jack.pin('L', HAUL - 6, LIFT + 6, loop(1), { space: 'world', in: 12, out: 8 }).hand(HAUL - 4, 'L', 'genggam', 9);
  // Sesudah talinya kendur, tangannya pindah ke jeratnya sendiri.
  jack.pin('R', NG(16), LIFT + 6, loop(-1), { space: 'world', in: 14, out: 8 }).hand(NG(6), 'A', 'genggam', 12);
}

/* ───────── Air di sekitarnya ───────── */
{
  const part = (name: Parameters<typeof jack.part>[0]) => (t: number) => jack.part(name, t), top = (t: number) => { const p = inSet(jack.part('chest', t)); return p.z > LIP ? null : world(v(p.x, level(p.x, p.z), p.z)); }, always = (t: number) => () => top(t) ?? world(EXIT);
  fx.wake(AR(4), FREE + 30, top, { every: 4, r: 0.95, hard: 0.85, held: (t) => t >= YANK }).spurt(AR(3), always(AR(3)), { up: 3.2, wide: 1.4, n: 90, size: 0.012 }).drip(AR(4), AR(60), part('head'), { rate: 1.6, spread: 0.3, fling: 0.3 });
  // Tiap kayuhan memecah airnya.
  for (let t = LW(6), k = 0; t < LP(20); t += 10, k++) { const s = k % 2 ? 'L' : 'R'; fx.spurt(t, () => { const p = inSet(jack.part(s, t)); return world(v(p.x, level(p.x, p.z), p.z)); }, { up: 2.2, wide: 1.1, n: 34, size: 0.011 }); }
  // Arus yang menabrak badan yang tertahan.
  for (let t = YANK; t < LEE; t += 3) fx.spurt(t, always(t), { up: 2.1 + (t < YANK + 20 ? 1.6 : 0), wide: 1.2, n: 16, size: 0.01, along: v(0, 0, 1.6) });
  for (let t = LEE; t < FREE; t += 9) fx.spurt(t, always(t), { up: 1.2, wide: 0.7, n: 8, size: 0.008 });
  fx.spurt(FREE + 3, always(FREE + 3), { up: 3, wide: 1.6, n: 90, size: 0.012 });
}
