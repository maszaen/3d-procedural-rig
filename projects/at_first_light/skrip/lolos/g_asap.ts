/**
 * Lolos · 7. Asap. Dia muncul dan semua bunyi kembali sekaligus. Di atas mereka menembak, di bawah dia bernapas di balik asap mereka sendiri.
 * Yang membocorkannya tali di lehernya: ujungnya mengapung dan bergerak sendiri.
 */
import { standUp, stepAside } from 'rigmo/sim/acting/actions';
import { path } from 'rigmo/sim/acting/rail';
import { travel } from 'rigmo/sim/acting/travel';
import { note } from 'rigmo/sim/acting/moveList';
import { aimRifle, reload } from 'rigmo/studio/acting/drill';
import { gunfire, type GunShot } from 'rigmo/studio/acting/gunfire';
import { fx } from './air';
import { bolt } from './c_kacau';
import { SNAP } from './e_pisau';
import { face as ahead0 } from './f_jatuh';
import { captain, cue, inSet, jack, level, LEVEL, ramp, rank, recruit, say, sergeant, show, stage, v, west1, west2, wife, world } from './panggung';

/** Kepalanya, dan mukanya di atas air. */
const face = (t: number) => jack.headAt(t);
/** Titik di dekatnya yang tidak ikut terangguk-angguk: `up` dari muka air, sisanya dari kepalanya yang dirata-rata. */
const still = (t: number, x: number, up: number, z: number) => { const p = v(0, 0, 0); for (const k of [-14, -5, 5, 14]) p.addScaledVector(face(Math.max(G0 + 2, t + k)), 0.25); return v(p.x + x, level(p.x, p.z) + up, p.z + z); };
/* ───────── Muncul ───────── */
const MUNCUL = 122, PECAH = 20;
export const G0 = show.length;
show.shot('muncul', MUNCUL, { fstop: 4.5, shake: 0.04, cam: [{ f: 0, eye: (t) => rise(t), at: (t) => aim(t), mm: 32, via: 'line' }, { f: PECAH + 26, mm: 34, via: 'soft' }, { f: MUNCUL, mm: 40 }], jolts: [[PECAH, 0.35]] }, (f) => {
  // Air tenang, tidak ada bunyi. Lalu semuanya kembali sekaligus.
  cue(f(PECAH), 'muncul', 1); say(f(PECAH + 1), 'j_hirup', { nod: 0 }); say(f(PECAH + 62), 'j_batuk', { nod: 0.6 });
  jack.look(f(0), 'sakit.2', 2, { mouthOpen: 0.95, sweat: 1 }).look(f(PECAH + 14), 'takut.2', 6, { mouthOpen: 0.6, sweat: 1 }).look(f(PECAH + 40), 'takut.4', 8, { sweat: 1 }).look(f(PECAH + 60), 'sakit.5', 4, { sweat: 1 }).look(f(PECAH + 78), 'takut.2', 6, { sweat: 0.8 });
});
const GM = show.find('muncul').f, out0 = () => face(GM(PECAH + 14)), rise = path([[GM(0), () => still(GM(PECAH + 14), 0.72, 0.36, 1.5)], [GM(PECAH + 22), () => still(GM(PECAH + 14), 0.74, 0.32, 1.52)], [GM(PECAH + 58), (t) => still(t, 0.62, 0.24, 1.4)], [GM(MUNCUL), (t) => still(t, 0.56, 0.22, 1.24)]]);
const aim = path([[GM(0), () => { const p = out0(); return v(p.x, LEVEL + 0.18, p.z); }], [GM(PECAH + 4), (t) => face(t).lerp(out0(), 0.4)], [GM(PECAH + 40), (t) => still(t, 0, 0.1, 0)], [GM(MUNCUL), (t) => still(t, 0, 0.12, 0)]]);
export { GM, PECAH };

/* ───────── "Dia masih hidup!" ───────── */
const HARAP = 98;
show.shot('dia masih hidup', HARAP, { fstop: 3.2, cam: [{ f: 0, eye: [-22.35, 1.3, 1.28], at: (t) => wife.headAt(t, -0.02), mm: 50, via: 'line' }, { f: HARAP, eye: [-22.45, 1.3, 1.14], mm: 53 }] }, (f) => {
  const him = (t: number) => face(Math.max(t, G0 + 12));
  standUp(wife, f(-22), { slow: 0.75 }); wife.pose(f(-22), { L: [0.52, -0.62, -0.42], R: [0.52, -0.62, -0.42], bend: 0, hp: 0 }, 18, 'soft').gaze(f(-14), him, 0.8, 8).look(f(-12), 'sadar.1', 6, { tear: 1 }).look(f(20), 'takut.4', 8, { tear: 1 }).look(f(44), 'senang.1', 8, { tear: 1 }).look(f(80), 'takut.2', 8, { tear: 1 });
  say(f(4), 'i_harap', { nod: 0.3 }); wife.pose(f(36), { lean: 9, bend: 8 }, 12, 'soft');
  // Keduanya ikut terbawa selangkah, tangannya masih di lengannya.
  travel(west2, f(-22), [[-23.57, -0.69]], { speed: 1.4, turn: 80 }); travel(west1, f(-19), [[-23.2, -1.08]], { speed: 1.4, turn: 44 });
  for (const h of [west1, west2]) h.gaze(f(10), him, 0.8, 9).look(f(14), 'sadar.3', 8).pose(f(-12), { bend: 8, lean: 0, hp: 0 }, 18, 'soft');
});

/* ───────── "Tembak! Tembak dia!" ───────── */
const TEMBAK = 96;
/** Tangan kiri kapten di pagar, sampai dia pergi. */
export const lean = { pin: undefined as unknown as typeof captain.newest };
/** Tempat kapten dan barisannya di pagar selatan. */
const RAIL = { captain: v(3.15, 0, -0.56), sergeant: v(4.15, 0, -0.6) }, POSTS = [-6.6, -5.35, -4.1, 5.75];
show.shot('tembak', TEMBAK, { fstop: 3.6, shake: 0.03, cam: [{ f: 0, eye: [2.35, 0.34, 1.86], at: (t) => captain.headAt(t, 0.02), mm: 44, via: 'line' }, { f: TEMBAK, eye: [2.4, 0.36, 1.72], mm: 49 }] }, (f) => {
  captain.look(f(-0.5), 'sadar.1', 1, {}, 'cut').gaze(f(-0.5), face, 0.7, 0.1).look(f(12), 'syok.2', 2).look(f(20), 'marah.1', 5).look(f(34), 'marah.3', 5);
  say(f(5), 'k_tembak', { nod: 0.7 }); captain.kick(f(34), 'bend', 9, 4, 8).kick(f(56), 'bend', 10, 4, 8).pose(f(32), { R: [0.16, -0.24, 0.95] }, 6, 'snap').hand(f(30), 'R', 'tunjuk', 5, { roll: 0 });
  sergeant.gaze(f(2), face, 0.7, 6).look(f(4), 'takut.3', 6);
});
{
  // Begitu badannya jatuh ke air mereka semua sudah lari ke pagar.
  const run = (h: typeof captain, late: number, way: Array<[number, number]>, turn: number, speed: number) => travel(h, SNAP + late, way, { speed, turn });
  const c = run(captain, 14, [[3.4, -1.6], [RAIL.captain.x, RAIL.captain.z]], -14, 3.4), s = run(sergeant, 20, [[1.6, -2.2], [3.6, -1.9], [RAIL.sergeant.x, RAIL.sergeant.z]], -22, 3.6);
  captain.gaze(c.arrive - 10, [1, LEVEL, 4], 0.8, 10).pose(c.arrive - 4, { bend: 13, lean: 4 }, 12, 'soft').look(c.arrive - 6, 'selidik.3', 8); sergeant.gaze(s.arrive - 10, [0.5, LEVEL, 4], 0.8, 10).pose(s.arrive - 4, { bend: 13, lean: 3, L: [0.2, -0.5, 0.6], R: [0.2, -0.5, 0.6] }, 12, 'soft').pin('L', s.arrive - 4, 1e7, [RAIL.sergeant.x + 0.22, 1.08, -0.15], { in: 10, out: 10 }).pin('R', s.arrive - 2, 1e7, [RAIL.sergeant.x - 0.24, 1.08, -0.15], { in: 10, out: 10 }).hand(s.arrive - 6, 'A', 'genggam', 9);
  captain.pin('L', c.arrive - 4, 1e7, [RAIL.captain.x + 0.24, 1.08, -0.15], { in: 10, out: 10 }).hand(c.arrive - 6, 'L', 'genggam', 9); lean.pin = captain.newest;
  for (const h of [captain, sergeant]) stage.footsteps(h, 'lari kayu', SNAP + 14, SNAP + 90, 0.8);
  rank.forEach((h, i) => { const r = run(h, 26 + i * 5, [[POSTS[i] * 0.94, -2.6], [POSTS[i], i === 3 ? -0.57 : -0.38]], [14, 10, 4, -6][i], 3.8 + 0.2 * i); h.gaze(r.arrive - 10, [0, LEVEL, 5], 0.8, 10).look(r.arrive - 4, 'takut.3', 8).pose(r.arrive - 4, { bend: 20, lean: 3 }, 12, 'soft'); stage.footsteps(h, 'lari kayu', r.from, r.to, 0.5); });
  recruit.pose(SNAP + 6, { ox: 0, side: 0 }, 11, 'soft'); stepAside(recruit, SNAP + 18, { to: [-1.9, -0.62], quick: 1 }); recruit.gaze(SNAP + 12, [0, LEVEL, 3], 0.9, 8).look(SNAP + 30, 'takut.4', 10, { tear: 0.6 });
}

/* ───────── Salvo pertama, dari atas topi mereka: laras-larasnya, dan satu kepala kecil di air ───────── */
const SALVO = 62, FIRE = 26;
show.shot('salvo', SALVO, { fstop: 9, shake: 0.04, cam: [{ f: 0, eye: [-5.06, 3.62, -1.5], at: (t) => over(t), mm: 34, via: 'line' }, { f: FIRE, mm: 42, via: 'line' }, { f: SALVO, mm: 44 }], jolts: [[FIRE, 0.45], [FIRE + 3, 0.4]] }, () => {});
const SV = show.find('salvo').f, mark0 = () => face(SV(FIRE)), over = path([[SV(0), () => mark0().lerp(v(-4.9, 0.5, 0.5), 0.3)], [SV(FIRE), () => mark0().lerp(v(-4.9, 0.5, 0.5), 0.2)], [SV(SALVO), () => mark0().lerp(v(-4.9, 0.5, 0.5), 0.2)]]);

/* ───────── Peluru di dalam air ───────── */
const SELAM = 116;
export const DIVE = SV(FIRE + 2);
show.shot('peluru di dalam air', SELAM, { fstop: 5.6, shake: 0.03, cam: [{ f: 0, eye: (t) => under1(t), at: (t) => face(t).add(v(0, 0.42 - 0.44 * ramp(SL(40), SL(84), t), 0)), mm: 24, via: 'line' }, { f: 48, mm: 26, via: 'soft' }, { f: SELAM, mm: 40 }] }, (f) => {
  cue(f(0), 'di dalam air', 1); jack.look(f(-0.5), 'takut.2', 1, {}, 'cut').look(f(56), 'sadar.3', 8).look(f(92), 'takut.3', 8); for (let n = 10; n < SELAM; n += 19) cue(f(n), 'jantung', 0.9);
});
const SL = show.find('peluru di dalam air').f, front = (left: number, up: number, ahead: number) => ahead0(SL(70), left, up, ahead);
const under1 = path([[SL(0), () => front(1.5, 0.1, 2.1)], [SL(SELAM), () => front(0.5, 0.08, 1.02)]]);

/* ───────── Asap mereka sendiri ───────── */
const ASAP = 96;
show.shot('asapnya', ASAP, { fstop: 4.5, shake: 0.03, cam: [{ f: 0, eye: [-4.86, 1.46, 1.22], at: [-5.42, 1.36, -0.35], mm: 25, via: 'line' }, { f: ASAP, eye: [-4.94, 1.46, 1.12], mm: 26 }] }, (f) => {
  // Mereka tidak melihat apa-apa lagi. Tangannya mengisi, matanya perih.
  rank.forEach((h, i) => { h.look(f(6 + i * 5), 'kesal.2', 5).look(f(40 + i * 6), 'bingung.3', 7).look(f([22, 58, 40, 30][i]), 'sakit.5', 3).look(f([34, 70, 52, 44][i]), 'kesal.2', 6); for (const k of [0, 6, 11]) h.kick(f([22, 58, 40, 30][i] + k), 'bend', 7 - k * 0.3, 2.5, 5).kick(f([22, 58, 40, 30][i] + k), 'hp', -8, 2.5, 5); }); cue(f(26), 'batuk prajurit', 0.6); cue(f(58), 'batuk prajurit', 0.5);
  for (const n of [12, 30, 44, 60]) cue(f(n), 'mengisi senapan', 0.7);
});

/* ───────── Dia bernapas di bawahnya ───────── */
const NAPAS = 84;
show.shot('bernapas di balik asap', NAPAS, { fstop: 3.4, shake: 0.03, cam: [{ f: 0, eye: () => still2().add(v(0.52, 0.0, 0.92)), at: (t) => face(t).add(v(0, 0.05, 0)), mm: 44, via: 'line' }, { f: NAPAS, mm: 48 }] }, (f) => {
  jack.look(f(-0.5), 'takut.3', 1, {}, 'cut').look(f(10), 'takut.4', 7, { mouthOpen: 0.4 }).gaze(f(6), [-1, 1.2, 0], 0, 8).look(f(48), 'sadar.3', 8, { mouthOpen: 0.25 }); cue(f(8), 'napas pelan', 0.9); cue(f(44), 'napas pelan', 0.9);
});
const still2 = () => { const p = face(show.find('bernapas di balik asap').f(20)); return v(p.x, LEVEL + 0.17, p.z); };

/* ───────── Ujung tali itu bergerak sendiri ───────── */
const UJUNG = 158, AIR = 40, KENA = 84;
show.shot('ujung talinya', UJUNG, { setups: [
  { f: 0, name: 'kapten', fstop: 3.6, cam: [{ f: 0, eye: [2.1, 1.02, 1.85], at: (t) => captain.headAt(t, -0.02), mm: 50, via: 'line' }, { f: AIR, mm: 53 }] },
  { f: AIR, name: 'air', fstop: 8, cam: [{ f: AIR, eye: [2.7, 1.42, 0.25], at: (t) => ropeEnd.at(t).add(v(-0.1, 0, -1.4)), mm: 190, via: 'line' }, { f: KENA, mm: 230 }] },
  { f: KENA, name: 'marah', fstop: 3.4, shake: 0.03, cam: [{ f: KENA, eye: [2.15, 1.0, 1.7], at: (t) => captain.headAt(t, -0.02), mm: 54, via: 'line' }, { f: UJUNG, mm: 60 }] },
] }, (f) => {
  captain.look(f(-0.5), 'kesal.2', 1, {}, 'cut').gaze(f(4), (t) => ropeEnd.at(t), 0.7, 10).pose(f(0), { R: [0.22, 0.3, 0.7] }, 6, 'soft').hand(f(0), 'R', 'rata', 6, { roll: 0 }).look(f(18), 'selidik.3', 8);
  for (let n = 4; n < 34; n += 7) captain.wrist(f(n), 'R', { dev: (n / 7) % 2 < 1 ? 26 : -22 }, 6);
  cue(f(AIR + 2), 'tali di air', 0.6); captain.look(f(KENA - 12), 'sadar.1', 5).look(f(KENA + 2), 'marah.3', 4).pose(f(KENA), { R: [0.12, 0.1, 0.96] }, 6, 'snap').hand(f(KENA), 'R', 'tunjuk', 5, { roll: 10 }); say(f(KENA + 2), 'k_tali', { nod: 0.6 }); captain.kick(f(KENA + 8), 'bend', 8, 4, 8).kick(f(KENA + 36), 'bend', 9, 4, 8);
  sergeant.gaze(f(AIR), (t) => ropeEnd.at(t), 0.7, 8);
});
/** Ujung tali yang mengapung, ruang set. Diisi badan2.ts. */
export const ropeEnd = { at: (_t: number) => v(0, LEVEL, 6) };

/* ───────── Tali di lehernya menunjuk ke dia ───────── */
const TUNJUK = 100, HIT2 = 22;
show.shot('talinya menunjuk', TUNJUK, { fstop: 5.6, shake: 0.03, cam: [{ f: 0, eye: (t) => under2(t), at: (t) => face(t).add(v(0, 0.24, 0)), mm: 27, via: 'line' }, { f: TUNJUK, mm: 32 }], jolts: [[HIT2 + 12, 0.35]] }, (f) => {
  cue(f(0), 'di dalam air', 1); jack.look(f(-0.5), 'takut.3', 1, {}, 'cut').look(f(HIT2 + 2), 'takut.2', 3).look(f(HIT2 + 14), 'sakit.2', 3).look(f(66), 'sadar.1', 6); cue(f(HIT2 + 12), 'lengan robek', 0.9); for (let n = 8; n < TUNJUK; n += 16) cue(f(n), 'jantung', 1);
});
const TU = show.find('talinya menunjuk').f, under2 = path([[TU(0), () => ahead0(TU(50), 0.3, -0.46, 1.66)], [TU(TUNJUK), () => ahead0(TU(50), 0.22, -0.16, 1.24)]]);
export { TU, SV, SL, HIT2, FIRE };

/* ───────── Dia menggulung talinya dan tenggelam lebih dalam ───────── */
const GULUNG = 112;
show.shot('menggulung talinya', GULUNG, { fstop: 5.6, cam: [{ f: 0, eye: (t) => under3(t), at: (t) => face(t).add(v(0, -0.1, 0)), mm: 34, via: 'line' }, { f: GULUNG, mm: 30 }] }, (f) => { jack.look(f(0), 'marah.1', 7).look(f(70), 'takut.4', 9); for (let n = 6; n < GULUNG; n += 22) cue(f(n), 'jantung', 0.9); });
const GL = show.find('menggulung talinya').f, under3 = path([[GL(0), () => ahead0(GL(14), 0.12, 0.04, 1.42)], [GL(18), () => ahead0(GL(14), -0.4, 0.04, 1.4)], [GL(GULUNG), () => ahead0(GL(14), -0.62, -0.1, 1.9)]]);
export { GL };

/* ───────── Airnya kosong ───────── */
/** Kapten meninggalkan pagarnya di frame ini. Jalannya ditulis di h_kapten.ts. */
export const leave = { at: 1e6 };
const KOSONG = 290, MUDA = 80, HILIR = 138, BIBIR = 226;
show.shot('airnya kosong', KOSONG, { setups: [
  { f: 0, name: 'sersan', fstop: 4.5, cam: [{ f: 0, eye: [2.75, 0.5, 2.05], at: (t) => sergeant.headAt(t, -0.04), mm: 44, via: 'line' }, { f: MUDA, eye: [2.8, 0.52, 1.92], mm: 48 }] },
  { f: MUDA, name: 'prajurit muda', fstop: 3.2, cam: [{ f: MUDA, eye: [-1.3, 1.12, 1.12], at: (t) => recruit.headAt(t, -0.06), mm: 52, via: 'line' }, { f: HILIR, eye: [-1.34, 1.14, 1.0], mm: 55 }] },
  { f: HILIR, name: 'kapten', fstop: 3.2, cam: [{ f: HILIR, eye: [2.4, 1.02, 1.42], at: (t) => captain.headAt(t, -0.02), mm: 54, via: 'line' }, { f: BIBIR, mm: 60 }] },
  { f: BIBIR, name: 'bibir', fstop: 11, cam: [{ f: BIBIR, eye: [5.6, 3.2, 1.6], at: [8.6, LEVEL + 0.4, 31.4], mm: 62, via: 'line' }, { f: KOSONG, mm: 74 }] },
] }, (f) => {
  sergeant.gaze(f(0), [-0.5, LEVEL, 8], 0.8, 7).look(f(2), 'bingung.3', 6).gaze(f(26), [3, LEVEL, 12], 0.8, 9).look(f(34), 'takut.3', 6); say(f(6), 's_mana', { nod: 0.4 });
  captain.look(f(0), 'marah.1', 6).gaze(f(4), [0, LEVEL, 8], 0.7, 8).pose(f(0), { R: [0.24, -0.6, 0.4] }, 10, 'soft').hand(f(2), 'R', 'kepal', 8);
  // Matanya menyusuri arus, pelan, sampai ke ujungnya. Baru dia tersenyum lagi.
  captain.gaze(f(HILIR - 10), [5, LEVEL - 0.3, 20], 0.8, 14).gaze(f(HILIR + 14), [7, LEVEL, 32], 0.85, 16).look(f(HILIR + 6), 'selidik.3', 9).look(f(HILIR + 30), 'licik.1', 12); say(f(HILIR + 26), 'k_simpan', { nod: 0.25 }); captain.pose(f(HILIR + 20), { bend: 2, lean: 0, hp: 4 }, 18, 'soft').look(f(HILIR + 70), 'licik.4', 10);
  rank.forEach((h, i) => h.gaze(f(6 + i * 4), [i - 3, LEVEL, 9 + i], 0.8, 9).look(f(10 + i * 4), 'bingung.3', 8));
  // Prajurit muda itu melihat sesuatu di hilir. Dia menengok ke kapten, lalu menutup mulutnya lagi.
  recruit.gaze(f(MUDA - 6), [1, LEVEL, 13], 0.85, 8).look(f(MUDA - 4), 'takut.3', 6).gaze(f(MUDA + 12), [4, LEVEL, 21], 0.85, 9).look(f(MUDA + 14), 'sadar.1', 5, { mouthOpen: 0.3 }).gaze(f(MUDA + 28), (t) => captain.headAt(t), 0.8, 7).look(f(MUDA + 34), 'takut.4', 7).gaze(f(MUDA + 46), [-1.4, 0.3, 0.9], 0.8, 9).pose(f(MUDA + 44), { bend: 9, hp: -10 }, 12, 'soft').look(f(MUDA + 46), 'sedih.1', 8);
  // Sudah selesai urusannya di atas sini. Dia turun sendiri.
  leave.at = f(BIBIR - 6);
});

/* ───────── Senapan mereka ───────── */
/** Dua kali menembak. `at` = tempatnya masuk ke air, `dir` = arahnya, di dunia. */
export const HITS: Array<{ t: number; at: () => ReturnType<typeof v>; dir: () => ReturnType<typeof v>; reach: number }> = [];
/** Lengan bajunya yang kena: di mana di lengan kanannya, 0 = bahu, 1 = siku. */
export const TORN = { at: 0, u: 0.7 };
export const upperArm = (t: number, u = TORN.u) => { const a = jack.part('chest', t, [-0.151, -0.045, 0]); jack.part('pelvis', t); return a.lerp(jack.wp.elbow[1].clone(), u); };
{
  const AS = show.find('asapnya').f, S2 = TU(HIT2), port = bolt.o.startle + 60, shots: GunShot[] = [], full: Array<ReturnType<typeof aimRifle>> = [];
  rank.forEach((h, i) => {
    const t1 = [SV(FIRE), SL(9), SV(FIRE + 3), SL(24)][i], t2 = S2 + [0, 4, 2, 7][i], off = [[-0.5, 0.4], [0.35, -0.25], [-0.15, 0.75], [0.6, 0.35]][i], near = [[0.24, 0.12], [-0.3, -0.2], [0.12, -0.24], [-0.1, 0.3]][i];
    // Tembakan kedua orang ini lewat tepat di lengan kanannya, satu setengah meter di bawah air.
    const through = i === 1 ? () => { const p = inSet(upperArm(t2 + 1.5)), d = v(p.x - h.get('x', t2), p.y - 1.1, p.z + 0.2).normalize(), k = (level(p.x, p.z) - p.y) / -d.y; return p.addScaledVector(d, -k); } : null;
    const mark = (t: number) => { const late = t > t1 + 40; if (late && through) return through(); const p = face(late ? Math.max(t2 - 2, Math.min(t, t2)) : Math.min(t, t1)), o = late ? near : off; return v(p.x + o[0], level(p.x, p.z), p.z + o[1]); };
    const up = (t: number) => Math.max(ramp(SV(-6 + i * 3), SV(FIRE - 7 + i), t) * (1 - ramp(t1 + 14, t1 + 30, t)), ramp(t2 - 44, t2 - 16, t) * (1 - ramp(t2 + 22, t2 + 44, t)));
    const g = aimRifle(stage, h, port + (i === 1 ? 70 : 0), 1e6, mark, up, { blade: 12 }); full.push(g);
    for (const t of [t1, t2]) { shots.push({ t, muzzle: g.muzzle, aim: (q) => world(mark(q)) }); h.kick(t, 'lean', -2.2, 3.2, 8).kick(t, 'twist', -6, 3, 8).look(t - 6, 'marah.1', 4).look(t + 6, 'kesal.2', 4); cue(t, 'tembakan', 0.9 + 0.1 * (i % 2)); HITS.push({ t: t + 1, at: () => world(mark(t)), dir: () => world(mark(t)).sub(g.muzzle(t)).normalize(), reach: t === t2 ? (i === 1 ? 2.7 : 2.1) : 1.5 }); }
    if (i === 1) TORN.at = t2 + 1.5;
    note(h, t1, 'membidik', 'condong lewat pagar, ke air'); note(h, AS(6), 'mengisi senapan', 'satu peluru dari tas di pinggangnya');
    h.pose(t1 + 26, { bend: 9 }, 16, 'soft').pose(t2 - 46, { bend: 19 }, 16, 'soft').pose(t2 + 30, { bend: 9 }, 18, 'soft'); reload(h, g, AS(6 + [30, 6, 18, 0][i]), { slow: 1.15, clumsy: i % 2 ? 0.8 : 0 });
  });
  cue(SV(FIRE + 10), 'gema tembakan', 1); cue(S2 + 12, 'gema tembakan', 1);
  // Asapnya menggantung di depan pagar, menutup sungainya, lalu turun dan mengambang di atas air.
  const pile = (t: number, n: number, seed: number) => Array.from({ length: n }, (_, k) => { const a = (k * 0.618 + seed) % 1, b = (k * 0.383 + seed) % 1, c = (k * 0.271 + seed) % 1, e = (k * 0.147 + seed) % 1; return { t0: t / 24 + 0.25 + 1.5 * a, life: (c > 0.6 && c < 0.9 ? 6 : 9) + 5 * b, x: world(v(c < 0.86 ? -8.6 + 10.2 * c : 4.9 + 16 * (c - 0.86), 0, 0)).x, y: 1.5 - 2.6 * a, z: world(v(0, 0, 0.75 + 1.4 * b)).z, vx: 0.25 * (a - 0.5), vy: 0.2 - 0.62 * e, vz: 0.26 + 0.5 * e, r0: 0.5 + 0.5 * a, r1: 1.7 + 1.5 * b, alpha: 0.34, seed: a, drag: 0.09 }; });
  const river1 = (t: number, n: number, seed: number) => Array.from({ length: n }, (_, k) => { const a = (k * 0.618 + seed) % 1, b = (k * 0.383 + seed) % 1, c = (k * 0.271 + seed) % 1; return { t0: t / 24 + 4.2 + 2.4 * a, life: 10 + 8 * b, x: world(v(-9.5 + 9.6 * c, 0, 0)).x, y: LEVEL + 0.9 + 2.6 * a, z: world(v(0, 0, 5 + 7 * b)).z, vx: -0.12 * a, vy: -0.12 * a, vz: 0.42 + 0.3 * c, r0: 0.9 + 0.7 * a, r1: 1.9 + 1.1 * b, alpha: 0.36, seed: b, drag: 0.03 }; });
  // Sebagian berbalik ke muka mereka sendiri.
  const back = (t: number, n: number, seed: number) => Array.from({ length: n }, (_, k) => { const a = (k * 0.618 + seed) % 1, b = (k * 0.383 + seed) % 1, c = (k * 0.271 + seed) % 1; return { t0: t / 24 + 3.6 + 5.5 * a, life: 3 + 2.5 * b, x: world(v(-7.6 + 4.6 * c, 0, 0)).x, y: 1.05 + 0.9 * b, z: world(v(0, 0, 0.75 - 0.3 * a)).z, vx: 0.2 * (b - 0.5), vy: 0.1 * a, vz: -0.3 - 0.25 * c, r0: 0.2 + 0.2 * a, r1: 0.7 + 0.6 * b, alpha: 0.22, seed: a, drag: 0.05 }; });
  gunfire(stage, shots, { wind: [0.1, 0.06, 0.4], thick: 2.2, life: 8, seed: 9, floor: world(v(0, LEVEL, 0)).y + 0.02, bank: [...pile(SV(FIRE), 168, 0.13), ...back(SV(FIRE), 60, 0.21), ...river1(SV(FIRE), 40, 0.4), ...pile(S2, 112, 0.57)] });
  HITS.forEach((h) => fx.bullet(h.t, h.at, h.dir, { reach: h.reach }));
}
