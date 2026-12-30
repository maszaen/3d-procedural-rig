/**
 * Lolos · badan Jack dari muncul di permukaan sampai tenggelam lagi. Simulasinya sama dan jamnya sama dengan badan.ts, jadi tidak ada
 * yang pindah tempat: di antara dua gambarnya dia terus berenang.
 */
import * as T from 'three';
import type { Attitude, FreeBody } from 'rigmo/sim/acting/freebody';
import { note } from 'rigmo/sim/acting/moveList';
import { RopeRun } from 'rigmo/sim/acting/ropeRun';
import { climb, flutter, sweep, tread } from 'rigmo/sim/acting/swim';
import { coiled } from 'rigmo/studio/acting/coiled';
import { fx } from './air';
import { under } from './a_koin';
import { body, collar, cutTake, lines, noose, smooth, trail } from './badan';
import { face as ahead, OUT, OVER } from './f_jatuh';
import { DIVE, GL, GM, HIT2, HITS, PECAH, ropeEnd, SL, SV, TORN, TU, upperArm } from './g_asap';
import { bed, inSet, jack, level, ramp, river, show, stage, v, world } from './panggung';

const at = (name: string) => show.find(name).f, NB = at('bernapas di balik asap'), KO = at('airnya kosong'), END = KO(40);
/** Badannya ditahan supaya kepalanya `high` meter di atas (minus: di bawah) muka air, tanpa terpental. */
function bob(q: Attitude, b: FreeBody, high: number, k = 1) { const h = b.at('head'), y = level(h.x, h.z) + high; q.thrust.y += T.MathUtils.clamp((16 * (y - h.y) - 6 * b.speed('head').y) * k, -7, 13); }
/** Ia hanyut pelan, dan mengayuh supaya tidak lebih cepat dari itu. */
function linger(q: Attitude, b: FreeBody, z: number, x = -0.8) { const p = b.at('pelvis'), s = b.speed('pelvis'); q.thrust.z += T.MathUtils.clamp(2.4 * (z - p.z) - 2.6 * s.z, -3.4, 3); q.thrust.x += T.MathUtils.clamp(1.6 * (x - p.x) - 2.2 * s.x, -1.8, 1.8); }
const facing = smooth([[OUT, 206], [GM(6), 60], [GM(PECAH), 26], [GM(PECAH + 40), 24], [GM(PECAH + 74), -20], [SV(0), 176], [SV(30), 180], [SL(0), 178], [SL(116), 172], [NB(-14), 30], [NB(0), 24], [NB(84), 20], [TU(0), 14], [TU(100), 6], [GL(0), 8], [GL(112), 4]]);
/** Sejauh apa ia dari jembatan, ruang set. */
const drift = smooth([[OUT, 7.4], [GM(PECAH), 8], [SV(0), 11], [SL(0), 11.4], [NB(0), 12.3], [TU(0), 13.1], [GL(0), 13.5], [KO(40), 14.6]]);
const from = OUT - OVER;
const swim = body.record(from, END - OUT, (t, q, b) => {
  const f = t + OVER;
  q.look = null; q.to = null; q.hr = 0; q.hy = 0; q.hp = 0; q.lock = 0; q.wind = { yaw: facing(f), rate: 110 }; q.face = null; q.turn = 0; q.upright = 1; q.tip = [0, 6]; q.thrust.set(0, 0, 0); q.air = 1; q.neck = 12;
  const p = b.at('head');
  if (f < DIVE) {
    // Menembus permukaan, meminum udaranya, lalu berputar mencari dari mana bunyinya.
    const u = f - GM(PECAH);
    if (u < 0) { climb(t, q, b, { hard: 1.05, every: 20, phase: 0.2 }); q.look = p.clone().add(v(0, 2, 0.2)); const lack = level(p.x, p.z) - p.y; q.thrust.y += T.MathUtils.clamp(9 * (lack / Math.max(0.08, -u / 24) - b.speed('head').y), -14, 26); q.R = [0.1, 0.97, 0.16]; }
    else {
      // Terlempar keluar sampai ketiak, jatuh lagi sampai hidungnya, minum air, baru bisa mengapung.
      tread(t, q, { hard: u < 60 ? 1.5 : 1.15 }); if (u < 12) { q.L = [0.6, 0.5, 0.42]; q.R = [0.3, 0.86, 0.3]; } q.hp = u < 46 ? 30 * (1 - ramp(20, 46, u)) : 0; if (u > 54 && u < 78) q.hp = -14; if (u > 80 && f < SV(0)) q.hy = 60 * ramp(80, 96, u); if (f > SV(-20)) q.look = v(-4, 1.4, -0.4);
      const high = u < 5 ? 0.4 : u < 30 ? 0.4 - 0.38 * ramp(5, 26, u) : u < 52 ? 0.02 + 0.16 * ramp(34, 46, u) : 0.17; bob(q, b, high + 0.03 * Math.sin(f * 0.19)); if (u < 4) q.thrust.y = 13;
    }
    linger(q, b, drift(f));
  } else if (f < SL(94)) {
    // Dibuang napasnya dan mendorong air ke atas: turun lebih cepat daripada menukik.
    const down = ramp(DIVE, DIVE + 10, f); q.air = 1 - 0.85 * down; sweep(t, q, { every: 26, phase: 0.5 }); const L = q.L; q.L = [L[0], -L[1], L[2]]; q.R = [q.R[0], -q.R[1], q.R[2]]; flutter(t, q, { rate: 1.3, wide: 0.2, bend: 0.2 }); q.arms = 11; q.legs = 8;
    bob(q, b, -2.35, 0.6 * down); linger(q, b, drift(f)); q.look = f > SL(52) ? b.spot(-0.18, 0.42, 0.62) : p.clone().add(v(0.4, 1.6, -0.8));
    // Tiap peluru yang lewat: badannya mengkerut.
    const flinch = Math.max(...HITS.slice(0, 4).map((h) => { const u = f - h.t; return u > 0 && u < 14 ? Math.sin((Math.PI * u) / 14) : 0; })); if (flinch > 0) { q.L = [0.2, 0.5, 0.5]; q.R = [0.2, 0.55, 0.45]; q.LF = [0.1, -0.62, 0.5]; q.RF = [0.1, -0.7, 0.4]; }
  } else if (f < TU(0)) {
    // Naik pelan, cuma sampai mukanya keluar.
    const upTo = ramp(SL(94), NB(-6), f); q.air = 0.3 + 0.7 * upTo; tread(t, q, { hard: 0.55 + 0.5 * (1 - upTo), low: 0.25 }); bob(q, b, -2.35 + 2.43 * upTo, 0.7); linger(q, b, drift(f)); if (f > NB(4)) q.hp = 24 + 4 * Math.sin(f * 0.13); if (f > NB(44)) { q.hp = 18; q.hy = 30 * Math.sin((f - NB(44)) * 0.07); }
  } else if (f < GL(0)) {
    q.air = 0.35; tread(t, q, { hard: 0.8, low: 0.2 }); bob(q, b, -1.5, 0.7); linger(q, b, drift(f), -0.3);
    // Matanya menyusuri tali itu, dari lehernya sendiri ke atas.
    q.look = f < TU(HIT2 + 18) ? p.clone().add(v(0.4, 1.8, -1.2)) : p.clone().add(v(0.2, 0.9, 1.3));
    const u = f - TU(HIT2 + 11); if (u > 0 && u < 20) { const w = Math.sin((Math.PI * u) / 20); q.R = [0.3, -0.5 - 0.2 * w, -0.5 * w]; q.hp = -18 * w; q.thrust.y -= 3 * w; }
  } else {
    // Tangan demi tangan talinya ditarik turun. Beratnya sendiri yang menenggelamkannya.
    const g = f - GL(0), a = g * 0.36, s = Math.sin(a); q.air = 0.15; q.R = [0.14, 0.62 + 0.32 * s, 0.42]; q.L = [0.24, 0.02 - 0.05 * s, 0.56]; q.arms = 12; flutter(t, q, { rate: 0.9, wide: 0.16, bend: 0.25 }); bob(q, b, -1.6 - 2.6 * ramp(GL(20), GL(112), f), 0.5); linger(q, b, drift(f), 0.2); q.look = b.spot(0.06, 0.9, 0.7);
  }
});
export const swimTake = cutTake(OUT, END, swim, OVER);
jack.perform(swimTake, { in: 0, out: 0, limbs: 0, limp: { until: 1e7, out: 1 } }); under.push([DIVE + 6, NB(-10), -0.8], [TU(-10), KO(60), -5]);
jack.hand(GM(8), 'A', 'longgar', 8).hand(DIVE, 'A', 'rata', 8).hand(NB(0), 'A', 'santai', 10).hand(GL(-4), 'A', 'cengkeram', 8);
note(jack, GM(0), 'menginjak air', 'baru muncul, kehabisan napas'); note(jack, DIVE, 'menyelam', 'mendorong air ke atas, menghindari peluru'); note(jack, GL(0), 'menggulung tali', 'tangan demi tangan, dililitkan di lengan bawah');

/* ───────── Talinya: mengapung, menunjuk, lalu digulung ───────── */
const nape = collar(swim), LONG = trail.o.length as number;
/** Yang sudah tergulung di lengan kirinya, meter. */
/** Di bawah asap talinya sudah ditarik tiga kali: dari jembatan terlihat berenang melawan arus. */
const UJ = at('ujung talinya'), TUGS = [36, 52, 68];
export const reeled = (f: number) => TUGS.reduce((n, k) => n + 0.5 * ramp(UJ(k), UJ(k + 9), f), 0) + 5.4 * ramp(GL(6), GL(106), f);
/** Letak satu bagian badannya tiap frame, dihitung sekali. */
const traced = (from: number, to: number, at: (f: number) => T.Vector3) => { let list: T.Vector3[] | null = null; return (f: number) => { list ??= Array.from({ length: to - from + 1 }, (_, i) => at(from + i)); const u = Math.min(to - from, Math.max(0, f - from)), i = Math.floor(u); return list[i].clone().lerp(list[Math.min(i + 1, to - from)], u - i); }; };
const pull = traced(GL(0), END, (f) => inSet(jack.part('R', f))), coil = traced(GL(0), END, (f) => inSet(jack.part('Lwrist', f)));
/** Selama digulung, yang menahan talinya tangannya, bukan lehernya. */
const held = (t: number) => { const f = t + OVER, u = ramp(GL(1), GL(12), f), p = nape(t); return u > 0 ? p.lerp(pull(f), u) : p; };
const trail2: RopeRun = new RopeRun({ from, to: END - OVER, length: (t) => LONG - reeled(t + OVER), start: (u) => trail.spot(u, from), water: river, float: 0.7, nodes: 44, pins: [{ u: 1, at: held }], solid: (q) => { const low = bed(q.x, q.z) + 0.03; return q.y < low ? v(0, low - q.y, 0) : null; } });
lines.push({ from: OUT, at: (t) => {
  const f = Math.min(t, END), pts = trail2.at(f - OVER), u = ramp(GL(1), GL(12), f);
  if (u <= 0) return pts.slice(0, -1).map((q) => world(q));
  // Dari tangan kanannya ke gulungan di lengan kirinya, lalu kendur sampai ke simpulnya.
  const a = pull(f), b = coil(f), n = nape(f - OVER), low = b.clone().lerp(n, 0.5).add(v(0, -0.14, 0.06));
  return [...pts, a.clone().lerp(b, 0.5).add(v(0, -0.05, 0.03)), b, low].map((q, i) => (i < pts.length ? q : pts[pts.length - 1].clone().lerp(q, u))).map((q) => world(q));
} });
ropeEnd.at = (t) => trail2.at(Math.min(t, END) - OVER)[1].clone();
/* ───────── Air di sekitarnya ───────── */
{
  const part = (name: Parameters<typeof jack.part>[0]) => (t: number) => jack.part(name, t), mouth = (t: number) => jack.part('head', t, [0, -0.07, 0.2]), top = (t: number) => { const p = inSet(jack.part('chest', t)); return world(v(p.x, level(p.x, p.z), p.z)); };
  const B0 = GM(PECAH);
  fx.wake(B0 + 1, DIVE + 8, top, { every: 4, r: 1.05, hard: 0.8 }).spurt(B0 - 5, () => top(B0 - 5), { up: 1.8, wide: 0.7, n: 30, size: 0.011 }).spurt(B0 - 1, () => top(B0), { up: 4.2, wide: 1.5, n: 120, size: 0.013 }).spurt(B0 + 2, () => top(B0 + 1), { up: 3.2, wide: 1.8, n: 110, size: 0.012 }).ring(B0 - 5, () => top(B0 - 5), { r: 0.8, life: 1.4, foam: 0.5, alpha: 0.8 }).ring(B0, () => top(B0), { r: 1.9, life: 2.2, foam: 0.95, alpha: 0.95 }).ring(B0 + 5, () => top(B0 + 5), { r: 1.4, life: 2, foam: 0.9, alpha: 0.9 });
  for (let n = 9; n < 100; n += 9) fx.spurt(B0 + n, () => top(B0 + n).add(v(0.34 * (n % 2 ? 1 : -1), 0, 0.2)), { up: 1.6, wide: 0.9, n: 16, size: 0.009 });
  fx.drip(B0, B0 + 80, part('head'), { rate: 3, spread: 0.32, fling: 0.35 }).drip(B0, B0 + 60, part('L'), { rate: 1.4, spread: 0.09 }).drip(B0, B0 + 60, part('R'), { rate: 1.6, spread: 0.09 });
  fx.bubbles(DIVE + 2, DIVE + 30, mouth, { rate: 5, size: 0.022, spread: 0.06, push: 0.5 }).bubbles(DIVE, DIVE + 24, part('chest'), { rate: 5, size: 0.016, spread: 0.36, down: 0.8 }).bubbles(SL(88), SL(92), mouth, { rate: 2, size: 0.012, spread: 0.03 });
  fx.wake(UJ(34), UJ(82), (t) => world(ropeEnd.at(t)), { every: 4, r: 0.34, hard: 0.25 });
  fx.wake(NB(-12), NB(84), top, { every: 10, r: 0.6, hard: 0.15 }); fx.bubbles(TU(6), TU(14), mouth, { rate: 2, size: 0.013, spread: 0.03 }).bubbles(TU(HIT2 + 12), TU(HIT2 + 28), mouth, { rate: 5, size: 0.022, spread: 0.05, push: 0.5 }).bubbles(GL(40), GL(48), mouth, { rate: 2, size: 0.014, spread: 0.03 });
}
/* Satu peluru yang kehabisan tenaga, tenggelam pelan di depan matanya. */
{
  const T0 = SL(46), T1 = SL(116), sink = (s: number) => ahead(SL(78), -0.2 + 0.03 * Math.sin(s * 3), 0.36 - 0.2 * s, 0.56 + 0.02 * Math.cos(s * 2.6)), lead = new T.MeshStandardMaterial({ color: 0x8b8f96, metalness: 0.75, roughness: 0.36 });
  stage.things.prop(() => { const m = new T.Mesh(new T.CapsuleGeometry(0.0075, 0.012, 6, 14), lead); return m; }, (t) => { if (t < T0 || t > T1) return null; const s = (t - T0) / 24; return { p: world(sink(s)), e: [s * 2.3, s * 1.1, 0.6 + s * 1.7], s: 1.6 }; });
  fx.bubbles(T0, T1 - 20, (t) => world(sink((t - T0) / 24)).add(v(0, 0.01, 0)), { rate: 0.7, size: 0.004, spread: 0.01, push: 0.05 });
}
/** Yang tergulung di lengan bawah kirinya, 0..1, dan seberapa ia sudah meluncur keluar. Diteruskan badan3.ts. */
export const spool = { much: (t: number) => reeled(t) / 6.9, slip: (_t: number) => 0 };
coiled(stage, jack, 'L', (t) => spool.much(t), { slip: (t) => spool.slip(t) });
/** Lengan baju kanannya yang robek kena peluru: sobekan yang menganga, dan secarik kainnya yang berkibar. Tetap ada sampai adegannya habis. */
stage.add((set) => {
  const g = new T.Group(), cloth = new T.MeshToonMaterial({ color: 0x3f6196, side: T.DoubleSide }), gash = new T.Mesh(new T.SphereGeometry(1, 18, 12), new T.MeshToonMaterial({ color: 0xc98f6c })), rim = new T.Mesh(new T.SphereGeometry(1, 18, 12), new T.MeshBasicMaterial({ color: 0x18233a }));
  gash.scale.set(0.012, 0.042, 0.013); gash.position.z = 0.0035; rim.scale.set(0.016, 0.05, 0.012);
  const flap = new T.PlaneGeometry(0.03, 0.06, 1, 6); flap.translate(0, -0.03, 0); const rag = [new T.Mesh(flap.clone(), cloth), new T.Mesh(flap.clone(), cloth)];
  rag[0].position.set(0.013, 0.02, 0.006); rag[1].position.set(-0.012, 0.034, 0.006); rag[1].scale.set(0.7, 0.7, 1); g.add(rim, gash, ...rag); set.add(g);
  return (t) => {
    g.visible = t >= TORN.at;
    if (!g.visible) return;
    const a = upperArm(t, 0.36), b = upperArm(t, 0.62), up = a.clone().sub(b).normalize(), out = v(-0.86, 0.1, 0.5).applyQuaternion(jack.facing('chest', t)); out.addScaledVector(up, -out.dot(up)).normalize();
    g.position.copy(b).addScaledVector(out, 0.047); g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v(0, 0, 0).crossVectors(up, out), up, out));
    rag.forEach((m, k) => { const s = t * 0.42 + k * 2.1; m.rotation.set(-0.55 - 0.4 * Math.sin(s), 0.25 * Math.sin(s * 0.7), 0.35 * (k ? -1 : 1)); });
  };
});
fx.bubbles(TORN.at, TORN.at + 12, (t) => upperArm(t), { rate: 4, size: 0.008, spread: 0.07, push: 0.5 });

/* Lehernya terendam dan talinya mengapung di depannya: simpulnya rebah di bawah air, tidak nongol di depan mulutnya. */
{ const N = show.find('bernapas di balik asap'); noose.o.flat = (t) => (t >= N.from && t < N.from + N.len ? 1 : t < SV(0) ? ramp(GM(36), GM(52), t) : 0); }
