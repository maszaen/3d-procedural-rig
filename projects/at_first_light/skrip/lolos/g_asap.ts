/**
 * Lolos · 7. Asap. Dia muncul, kapten melihat kepalanya, dan mereka menembak. Dia menyelam lebih dalam, dan talinya tersangkut: arusnya
 * menahan dia di lehernya sendiri. Di bawah sana jerat itu dilepasnya. Tenaganya untuk ke tepi, tapi arusnya membawa dia ke hilir. Di atas
 * mereka cuma melihat talinya yang menegang, dan menembaki ujungnya. Yang ada di sana lingkaran kosong.
 */
import { standUp, stepAside } from 'rigmo/sim/acting/actions';
import { note } from 'rigmo/sim/acting/moveList';
import { path } from 'rigmo/sim/acting/rail';
import { travel } from 'rigmo/sim/acting/travel';
import { aimRifle, reload } from 'rigmo/studio/acting/drill';
import { gunfire, type GunShot } from 'rigmo/studio/acting/gunfire';
import { fx } from './air';
import { BANK, FORK, HOLD_ROCK, THROUGH } from './arus';
import { bolt } from './c_kacau';
import { SNAP } from './e_pisau';
import { eased } from './f_jatuh';
import { captain, cue, jack, level, LEVEL, ramp, rank, recruit, say, sergeant, show, stage, v, west1, west2, wife, world } from './panggung';

/** Kepalanya, dan mukanya di atas air. */
const face = (t: number) => jack.headAt(t);
/** Titik di dekatnya yang ikut hanyut tapi tidak ikut terangguk: `up` dari muka air. */
const still = (t: number, x: number, up: number, z: number) => { const p = v(0, 0, 0); for (const k of [-14, -5, 5, 14]) p.addScaledVector(face(Math.min(GM(MUNCUL) - 1, Math.max(G0 + 2, t + k))), 0.25); return v(p.x + x, level(p.x, p.z) + up, p.z + z); };

/* ───────── Muncul ───────── */
const MUNCUL = 104, PECAH = 16, JAUH = 60;
export const G0 = show.length;
show.shot('muncul', MUNCUL, { setups: [
  { f: 0, name: 'muka', fstop: 4.5, shake: 0.07, cam: [{ f: 0, eye: (t) => rise(t), at: (t) => aim(t), mm: 34, via: 'line' }, { f: JAUH, mm: 40 }], jolts: [[PECAH, 0.4]] },
  // Dari muka airnya: kepalanya kecil, jembatannya besar, dan orang-orang itu di pagarnya.
  { f: JAUH, name: 'di bawah mereka', fstop: 11, shake: 0.09, cam: [{ f: JAUH, eye: (t) => still(t, 0.55, 0.16, 2.3), at: (t) => still(t, -0.1, 1.72, -1.4), mm: 19, via: 'line' }, { f: MUNCUL, eye: (t) => still(t, 0.5, 0.15, 2.15), at: (t) => still(t, -0.1, 1.86, -1.4), mm: 19 }] },
] }, (f) => {
  // Napasnya sudah habis di bawah. Lalu semuanya kembali sekaligus.
  cue(f(PECAH), 'muncul', 1); say(f(PECAH + 1), 'j_hirup', { nod: 0 }); say(f(PECAH + 44), 'j_batuk', { nod: 0.6 });
  jack.look(f(0), 'sakit.2', 2, { mouthOpen: 0.95, sweat: 1 }).look(f(PECAH + 16), 'takut.2', 6, { mouthOpen: 0.6, sweat: 1 }).look(f(PECAH + 42), 'sakit.5', 4, { sweat: 1 }).look(f(PECAH + 60), 'takut.4', 6, { sweat: 0.8 });
});
const GM = show.find('muncul').f, out0 = () => face(GM(PECAH + 10)), rise = path([[GM(0), () => still(GM(PECAH + 8), 1.0, 0.34, 1.35)], [GM(PECAH + 8), (t) => still(t, 0.95, 0.32, 1.38)], [GM(JAUH), (t) => still(t, 0.72, 0.24, 1.2)]]);
const aim = path([[GM(0), () => { const p = out0(); return v(p.x, LEVEL + 0.16, p.z - 0.3); }], [GM(PECAH + 4), (t) => face(t).lerp(out0(), 0.3)], [GM(PECAH + 30), (t) => still(t, 0, 0.12, 0)], [GM(JAUH), (t) => still(t, 0, 0.12, 0)]]);
export { GM, PECAH };

/* ───────── "Dia masih hidup!" ───────── */
const HARAP = 98;
/** Yang mereka lihat dari atas selagi ia berhenti di gambarnya: kepalanya di air itu. */
const him = (t: number) => face(Math.max(t, G0 + 12));
show.shot('dia masih hidup', HARAP, { fstop: 3.2, cam: [{ f: 0, eye: [-22.35, 1.3, 1.28], at: (t) => wife.headAt(t, -0.02), mm: 50, via: 'line' }, { f: HARAP, eye: [-22.45, 1.3, 1.14], mm: 53 }] }, (f) => {
  standUp(wife, f(-22), { slow: 0.75 }); wife.pose(f(-22), { L: [0.52, -0.62, -0.42], R: [0.52, -0.62, -0.42], bend: 0, hp: 0, y: 0.035 }, 18, 'soft').gaze(f(-14), him, 0.8, 8).look(f(-12), 'sadar.1', 6, { tear: 1 }).look(f(20), 'takut.4', 8, { tear: 1 }).look(f(44), 'senang.1', 8, { tear: 1 }).look(f(80), 'takut.2', 8, { tear: 1 });
  say(f(4), 'i_harap', { nod: 0.3 }); wife.pose(f(36), { lean: 9, bend: 8 }, 12, 'soft');
  // Keduanya ikut terbawa selangkah, tangannya masih di lengannya.
  travel(west2, f(-22), [[-23.57, -0.69]], { speed: 1.4, turn: 80 }); travel(west1, f(-19), [[-23.2, -1.08]], { speed: 1.4, turn: 44 });
  for (const h of [west1, west2]) h.gaze(f(10), him, 0.8, 9).look(f(14), 'sadar.3', 8).pose(f(-12), { bend: 8, lean: 0, hp: 0 }, 18, 'soft');
});

/* ───────── "Tembak! Tembak dia!" ───────── */
const TEMBAK = 96;
/** Tempat kapten dan barisannya di pagar selatan. */
const RAIL = { captain: v(3.15, 0, -0.56), sergeant: v(4.15, 0, -0.6) }, POSTS = [-6.6, -5.35, -4.1, 5.75];
show.shot('tembak', TEMBAK, { fstop: 3.6, shake: 0.03, cam: [{ f: 0, eye: [2.35, 0.34, 1.86], at: (t) => captain.headAt(t, 0.02), mm: 44, via: 'line' }, { f: TEMBAK, eye: [2.4, 0.36, 1.72], mm: 49 }] }, (f) => {
  captain.look(f(-0.5), 'sadar.1', 1, {}, 'cut').gaze(f(-0.5), him, 0.7, 0.1).look(f(12), 'syok.2', 2).look(f(20), 'marah.1', 5).look(f(34), 'marah.3', 5);
  say(f(5), 'k_tembak', { nod: 0.7 }); captain.kick(f(34), 'bend', 9, 4, 8).kick(f(56), 'bend', 10, 4, 8).pose(f(32), { R: [0.16, -0.24, 0.95] }, 6, 'snap').hand(f(30), 'R', 'tunjuk', 5, { roll: 0 });
  sergeant.gaze(f(2), him, 0.7, 6).look(f(4), 'takut.3', 6);
});
{
  // Begitu badannya jatuh ke air mereka semua sudah lari ke pagar.
  const run = (h: typeof captain, late: number, way: Array<[number, number]>, turn: number, speed: number) => travel(h, SNAP + late, way, { speed, turn });
  const c = run(captain, 14, [[3.4, -1.6], [RAIL.captain.x, RAIL.captain.z]], -14, 3.4), s = run(sergeant, 20, [[1.6, -2.2], [3.6, -1.9], [RAIL.sergeant.x, RAIL.sergeant.z]], -22, 3.6);
  captain.gaze(c.arrive - 10, [1, LEVEL, 4], 0.8, 10).pose(c.arrive - 4, { bend: 13, lean: 4 }, 12, 'soft').look(c.arrive - 6, 'selidik.3', 8); sergeant.gaze(s.arrive - 10, [0.5, LEVEL, 4], 0.8, 10).pose(s.arrive - 4, { bend: 13, lean: 3, L: [0.2, -0.5, 0.6], R: [0.2, -0.5, 0.6] }, 12, 'soft').pin('L', s.arrive - 4, 1e7, [RAIL.sergeant.x + 0.24, 1.08, -0.15], { in: 10, out: 10 }).hand(s.arrive - 6, 'L', 'genggam', 9);
  captain.pin('L', c.arrive - 4, 1e7, [RAIL.captain.x + 0.24, 1.08, -0.15], { in: 10, out: 10 }).hand(c.arrive - 6, 'L', 'genggam', 9);
  for (const h of [captain, sergeant]) stage.footsteps(h, 'lari kayu', SNAP + 14, SNAP + 90, 0.8);
  rank.forEach((h, i) => { const r = run(h, 26 + i * 5, [[POSTS[i] * 0.94, -2.6], [POSTS[i], i === 3 ? -0.57 : -0.38]], [5, 8, 4, -6][i], 3.8 + 0.2 * i); h.gaze(r.arrive - 10, [0, LEVEL, 5], 0.8, 10).look(r.arrive - 4, 'takut.3', 8).pose(r.arrive - 4, { bend: i ? 20 : 16, lean: 3 }, 12, 'soft'); stage.footsteps(h, 'lari kayu', r.from, r.arrive, 0.6); });
  recruit.pose(SNAP + 6, { ox: 0, side: 0 }, 11, 'soft'); stepAside(recruit, SNAP + 18, { to: [-1.9, -0.62], quick: 1 }); recruit.gaze(SNAP + 12, [0, LEVEL, 3], 0.9, 8).look(SNAP + 30, 'takut.4', 10, { tear: 0.6 });
}

/* ───────── Salvo pertama, dari ujung barisan mereka: laras-larasnya, satu kepala kecil yang hanyut, dan ujung sungainya di belakang ───────── */
const SALVO = 62, FIRE = 26;
show.shot('salvo', SALVO, { fstop: 9, shake: 0.04, cam: [{ f: 0, eye: [-7.35, 2.62, 0.1], at: [-4.15, -3, 2.45], mm: 22, via: 'line' }, { f: FIRE, eye: [-7.25, 2.6, 0.1], at: [-4.0, -3.4, 2.65], mm: 24, via: 'line' }, { f: SALVO, eye: [-7.2, 2.6, 0.1], mm: 24.5 }], jolts: [[FIRE, 0.45], [FIRE + 3, 0.4]] }, () => {});
const SV = show.find('salvo').f;

/* ───────── Dia menyelam lebih dalam, dan talinya menahan dia ───────── */
const SELAM = 156, KAIT = 70, SENTAK = 96;
export const DIVE = SV(FIRE + 2);
/** Ujung talinya masuk ke sela cabang itu, dan talinya habis: ia tersentak di lehernya. */
export const JAM = show.length + KAIT + 16, YANK = show.length + SENTAK + 6;
show.shot('menyelam', SELAM, { setups: [
  // Dari depannya, sedikit di bawah: dia menukik ke arah kita, dan jejak pelurunya turun di sekelilingnya.
  { f: 0, name: 'peluru', fstop: 5.6, shake: 0.07, cam: [{ f: 0, eye: (t) => near1(t, 0.95, -0.35, 2.15), at: (t) => near1(t, 0, 0.12, -0.1), mm: 25, via: 'line' }, { f: KAIT, eye: (t) => near1(t, 1.05, -0.1, 1.85), at: (t) => near1(t, 0, 0.02, 0.05), mm: 27 }] },
  { f: KAIT, name: 'sela cabang', fstop: 4, shake: 0.05, cam: [{ f: KAIT, eye: () => FORK.clone().addScaledVector(THROUGH, 0.8).add(v(0.72, 0.42, 0.05)), at: () => FORK.clone().add(v(0.02, 0.02, -0.02)), mm: 32, via: 'line' }, { f: SENTAK, mm: 38 }] },
  { f: SENTAK, name: 'tersentak', fstop: 5, shake: 0.09, cam: [{ f: SENTAK, eye: (t) => near2(t, 2.15, 0.08, 0.1), at: (t) => near2(t, 0, 0.0, -0.05), mm: 26, via: 'line' }, { f: SENTAK + 18, eye: (t) => near2(t, 2.1, 0.1, -0.15), mm: 27, via: 'soft' }, { f: SELAM, eye: (t) => near2(t, 1.9, 0.12, -0.8), at: (t) => near2(t, 0, 0.06, 0.14), mm: 30 }] },
], jolts: [[SENTAK + 6, 0.8]] }, (f) => {
  cue(f(0), 'di dalam air', 1); for (let n = 8; n < SELAM; n += 17) cue(f(n), 'jantung', 0.9);
  jack.look(f(-0.5), 'takut.2', 1, {}, 'cut').look(f(30), 'takut.4', 7).look(f(SENTAK - 4), 'takut.3', 3); cue(JAM, 'tali tersangkut', 1); cue(YANK, 'tali tegang', 1);
  jack.look(YANK, 'syok.2', 2).look(YANK + 7, 'sakit.2', 4, { mouthOpen: 0.7 }).look(YANK + 34, 'sakit.5', 6); cue(YANK + 3, 'gelembung', 1);
});
const ML = show.find('menyelam').f, near1 = eased(ML(0), ML(KAIT)), near2 = eased(YANK + 4);

/* ───────── Asap mereka sendiri ───────── */
const ASAP = 84;
show.shot('asapnya', ASAP, { fstop: 4.5, shake: 0.03, cam: [{ f: 0, eye: [-4.86, 1.46, 1.22], at: [-5.42, 1.36, -0.35], mm: 25, via: 'line' }, { f: ASAP, eye: [-4.94, 1.46, 1.12], mm: 26 }] }, (f) => {
  // Mereka tidak melihat apa-apa lagi. Tangannya mengisi, matanya perih.
  rank.forEach((h, i) => { h.look(f(6 + i * 5), 'kesal.2', 5).look(f(40 + i * 6), 'bingung.3', 7).look(f([22, 52, 40, 30][i]), 'sakit.5', 3).look(f([34, 64, 52, 44][i]), 'kesal.2', 6); for (const k of [0, 6, 11]) h.kick(f([22, 52, 40, 30][i] + k), 'bend', 7 - k * 0.3, 2.5, 5).kick(f([22, 52, 40, 30][i] + k), 'hp', -8, 2.5, 5); });
  for (const n of [12, 30, 44, 60]) cue(f(n), 'mengisi senapan', 0.7);
});

/* ───────── Jeratnya dilepas. Selama talinya menegang ia tidak bisa dibuka, jadi badannya ditarik maju dulu ───────── */
const LEPAS = 168;
/** Tarikannya, kendurnya, jerat yang mulai diangkat, dan tangannya yang melepas. */
export const HAUL = show.length + 10, LEE = show.length + 58, LIFT = show.length + 66, FREE = LIFT + 52;
show.shot('melepas jerat', LEPAS, { fstop: 4, shake: 0.06, cam: [{ f: 0, eye: (t) => near3(t, 1.2, 0.02, -0.98), at: (t) => near3(t, 0.02, 0.14, -0.2), mm: 30, via: 'line' }, { f: 60, eye: (t) => near3(t, 1.1, 0.04, -0.98), mm: 32, via: 'line' }, { f: LEPAS, eye: (t) => near3(t, 1.08, 0.05, -1.02), at: (t) => near3(t, 0.02, 0.16, -0.24), mm: 32 }] }, (f) => {
  cue(f(0), 'di dalam air', 1); for (let n = 4, w = 17; n < LEPAS; n += w, w = Math.max(11, w - 0.6)) cue(f(n), 'jantung', 1);
  jack.look(f(-0.5), 'sakit.2', 1, { mouthOpen: 0.4 }, 'cut').look(HAUL, 'marah.2', 6).look(HAUL + 30, 'marah.3', 5).look(LIFT + 4, 'marah.1', 6).look(LIFT + 34, 'sadar.1', 6).look(FREE + 3, 'takut.2', 5);
  cue(HAUL + 4, 'tali berderit', 0.8); cue(HAUL + 26, 'tali berderit', 0.8); cue(LIFT + 6, 'jerat lepas', 0.9); cue(f(30), 'gelembung', 0.8);
});
const LJ = show.find('melepas jerat').f, near3 = eased(LJ(0), LIFT + 20);
export { LJ };

/* ───────── Ke tepi. Semua tenaganya ke samping, dan tepinya terus lewat ───────── */
const TEPI = 176, SAMBAR = 82;
/** Tangannya sampai ke batu itu, dan terlepas lagi. */
export const REACH = show.length + 122, SLIP = REACH + 22;
show.shot('ke tepi', TEPI, { setups: [
  { f: 0, name: 'tepinya', fstop: 8, shake: 0.06, cam: [{ f: 0, eye: (t) => near4(t, 2.35, 0.72, -0.35), at: (t) => near4(t, -2.2, 0.0, 0.35), mm: 25, via: 'line' }, { f: SAMBAR, eye: (t) => near4(t, 1.95, 0.64, -0.3), at: (t) => near4(t, -2.2, -0.05, 0.3), mm: 27 }] },
  // Dari tepinya, di belakang batu itu: mukanya, dan arus yang menggesernya ke samping selagi ia mendekat.
  { f: SAMBAR, name: 'batunya', fstop: 5.6, shake: 0.07, cam: [{ f: SAMBAR, eye: () => v(BANK.x - 1.3, HOLD_ROCK.y + 1.6, BANK.z - 0.4), at: (t) => toHim(t), mm: 28, via: 'line' }, { f: TEPI, eye: () => v(BANK.x - 1.2, HOLD_ROCK.y + 1.6, BANK.z - 0.34), mm: 31 }] },
] }, (f) => {
  cue(f(0), 'di dalam air', 1); for (let n = 4; n < TEPI; n += 12) cue(f(n), 'jantung', 1); cue(REACH, 'tangan di batu', 0.7); cue(f(60), 'gelembung', 0.7);
  jack.look(f(-0.5), 'takut.4', 1, {}, 'cut').look(f(20), 'marah.2', 7).look(f(74), 'sakit.2', 7).look(REACH - 4, 'marah.3', 4).look(SLIP - 2, 'takut.2', 3);
});
const KT = show.find('ke tepi').f, near4 = eased(KT(0), REACH), near5 = eased(KT(SAMBAR)), toHim = path([[KT(SAMBAR), (t) => near5(t, 0.1, 0.02, 0.1)], [REACH, (t) => near5(t, -0.1, 0.02, -0.05)], [KT(TEPI), (t) => near5(t, -0.1, 0.0, -0.3)]]);
export { KT, ML, SAMBAR };

/* ───────── Dari atas yang kelihatan cuma talinya: menegang, bergetar, seperti ada yang menariknya ───────── */
const UJUNG = 154, AIR = 40, KENA = 84;
show.shot('ujung talinya', UJUNG, { setups: [
  { f: 0, name: 'kapten', fstop: 3.6, cam: [{ f: 0, eye: [2.1, 1.02, 1.85], at: (t) => captain.headAt(t, -0.02), mm: 50, via: 'line' }, { f: AIR, mm: 53 }] },
  { f: AIR, name: 'air', fstop: 8, cam: [{ f: AIR, eye: [2.7, 1.42, 0.25], at: () => loose.mid(), mm: 104, via: 'line' }, { f: KENA, at: () => loose.mid().lerp(loose.at(UJ(KENA)), 0.8), mm: 138 }] },
  { f: KENA, name: 'marah', fstop: 3.4, shake: 0.03, cam: [{ f: KENA, eye: [2.15, 1.0, 1.7], at: (t) => captain.headAt(t, -0.02), mm: 54, via: 'line' }, { f: UJUNG, mm: 60 }] },
] }, (f) => {
  captain.look(f(-0.5), 'kesal.2', 1, {}, 'cut').gaze(f(4), (t) => loose.at(t), 0.7, 10).pose(f(0), { R: [0.22, 0.3, 0.7] }, 6, 'soft').hand(f(0), 'R', 'rata', 6, { roll: 0 }).look(f(18), 'selidik.3', 8);
  for (let n = 4; n < 34; n += 7) captain.wrist(f(n), 'R', { dev: (n / 7) % 2 < 1 ? 26 : -22 }, 6);
  cue(f(AIR + 2), 'tali di air', 0.6); captain.look(f(KENA - 12), 'sadar.1', 5).look(f(KENA + 2), 'marah.3', 4).pose(f(KENA), { R: [0.12, 0.1, 0.96] }, 6, 'snap').hand(f(KENA), 'R', 'tunjuk', 5, { roll: 10 }); say(f(KENA + 2), 'k_tali', { nod: 0.6 }); captain.kick(f(KENA + 8), 'bend', 8, 4, 8).kick(f(KENA + 36), 'bend', 9, 4, 8);
  sergeant.gaze(f(AIR), (t) => loose.at(t), 0.7, 8);
});
const UJ = show.find('ujung talinya').f;
/** Jerat yang kosong di ujung tali itu, dan tengah talinya di muka air, ruang set. Diisi badan2.ts. */
export const loose = { at: (_t: number) => v(0, LEVEL, 13), mid: () => v(0, LEVEL, 9) };

/* ───────── Salvo kedua, tepat di ujung talinya. Di bawah, lingkaran itu kosong ───────── */
const SALVO2 = 52, FIRE2 = 20, KOSONG = 66, DOR = 8;
show.shot('salvo kedua', SALVO2, { fstop: 9, shake: 0.04, cam: [{ f: 0, eye: [-5.06, 3.62, -1.5], at: () => spot2(), mm: 42, via: 'line' }, { f: SALVO2, mm: 46 }], jolts: [[FIRE2, 0.45], [FIRE2 + 3, 0.4]] }, () => {});
const S2 = show.find('salvo kedua').f, spot2 = () => loose.at(S2(FIRE2)).lerp(v(-4.9, 0.5, 0.5), 0.2);
show.shot('jerat kosong', KOSONG, { fstop: 5, shake: 0.05, cam: [{ f: 0, eye: () => ring().add(v(1.12, -0.5, 1.0)), at: () => ring().add(v(0, -0.06, 0)), mm: 34, via: 'line' }, { f: KOSONG, eye: () => ring().add(v(0.95, -0.56, 0.86)), at: () => ring(), mm: 37 }] }, (f) => { cue(f(0), 'di dalam air', 1); });
const JK = show.find('jerat kosong').f, ring = () => { const p = v(0, 0, 0); for (const k of [6, 18, 30, 42, 54]) p.addScaledVector(loose.at(JK(k)), 0.2); return p; };
export { JK };

/* ───────── "Ke mana dia?!" ───────── */
const TIADA = 322, TANYA = 88, MUDA = 150, HILIR = 206, UJUNG2 = 282;
show.shot('lingkaran kosong', TIADA, { setups: [
  { f: 0, name: 'di muka air', fstop: 8, cam: [{ f: 0, eye: [2.7, 1.42, 0.25], at: (t) => loose.at(t).add(v(0, 0.05, 0)), mm: 210, via: 'line' }, { f: TANYA, mm: 300 }] },
  { f: TANYA, name: 'sersan', fstop: 4.5, cam: [{ f: TANYA, eye: [2.75, 0.5, 2.05], at: (t) => sergeant.headAt(t, -0.04), mm: 44, via: 'line' }, { f: MUDA, eye: [2.8, 0.52, 1.92], mm: 48 }] },
  { f: MUDA, name: 'prajurit muda', fstop: 3.2, cam: [{ f: MUDA, eye: [-1.3, 1.12, 1.12], at: (t) => recruit.headAt(t, -0.06), mm: 52, via: 'line' }, { f: HILIR, eye: [-1.34, 1.14, 1.0], mm: 55 }] },
  { f: HILIR, name: 'kapten', fstop: 3.2, cam: [{ f: HILIR, eye: [2.4, 1.02, 1.42], at: (t) => captain.headAt(t, -0.02), mm: 54, via: 'line' }, { f: UJUNG2, mm: 60 }] },
  { f: UJUNG2, name: 'ujung sungainya', fstop: 11, cam: [{ f: UJUNG2, eye: [5.6, 3.2, 1.6], at: [8.2, LEVEL + 0.4, 31.4], mm: 58, via: 'line' }, { f: TIADA, mm: 66 }] },
] }, (f) => {
  cue(f(4), 'tali di air', 0.5);
  sergeant.gaze(f(TANYA - 30), (t) => loose.at(t), 0.8, 9).look(f(TANYA - 20), 'bingung.3', 6).gaze(f(TANYA + 26), [3, LEVEL, 16], 0.8, 9).look(f(TANYA + 34), 'takut.3', 6); say(f(TANYA + 4), 's_mana', { nod: 0.4 });
  // Lingkarannya utuh. Bukan putus, dibuka.
  captain.gaze(f(0), (t) => loose.at(t), 0.75, 8).look(f(TANYA - 30), 'bingung.3', 8).pose(f(0), { R: [0.24, -0.6, 0.4] }, 10, 'soft').hand(f(2), 'R', 'kepal', 8).look(f(TANYA + 20), 'marah.1', 8);
  // Matanya menyusuri arus, pelan, sampai ke ujungnya. Baru dia tersenyum lagi.
  captain.gaze(f(HILIR - 10), [5, LEVEL - 0.3, 20], 0.8, 14).gaze(f(HILIR + 12), [7, LEVEL, 32], 0.85, 16).look(f(HILIR + 4), 'selidik.3', 9).look(f(HILIR + 26), 'licik.1', 12); say(f(HILIR + 20), 'k_simpan', { nod: 0.25 }); captain.pose(f(HILIR + 16), { bend: 2, lean: 0, hp: 4 }, 18, 'soft').look(f(HILIR + 62), 'licik.4', 10);
  rank.forEach((h, i) => h.gaze(f(TANYA + 6 + i * 4), [i - 3, LEVEL, 12 + i], 0.8, 9).look(f(TANYA + 10 + i * 4), 'bingung.3', 8));
  // Prajurit muda itu melihat lingkaran itu, dan mengerti. Dia menengok ke kapten, lalu menutup mulutnya lagi.
  recruit.gaze(f(MUDA - 6), (t) => loose.at(t), 0.85, 8).look(f(MUDA - 4), 'takut.3', 6).look(f(MUDA + 12), 'sadar.1', 5, { mouthOpen: 0.3 }).gaze(f(MUDA + 26), (t) => captain.headAt(t), 0.8, 7).look(f(MUDA + 32), 'takut.4', 7).gaze(f(MUDA + 42), [-1.4, 0.3, 0.9], 0.8, 9).pose(f(MUDA + 40), { bend: 9, hp: -10 }, 12, 'soft').look(f(MUDA + 42), 'sedih.1', 8);
});

/* ───────── Senapan mereka ───────── */
/** Tiap peluru: `at` = tempatnya masuk ke air, `dir` = arahnya, di dunia. */
export const HITS: Array<{ t: number; at: () => ReturnType<typeof v>; dir: () => ReturnType<typeof v>; reach: number }> = [];
{
  const AS = show.find('asapnya').f, T2 = S2(FIRE2), port = bolt.o.startle + 60, shots: GunShot[] = [], full: Array<ReturnType<typeof aimRifle>> = [];
  rank.forEach((h, i) => {
    // Salvo pertama ke kepalanya, dua susulannya ke tempat ia menyelam. Yang kedua ke ujung talinya: dua waktu itu juga, dua dilihat dari bawah.
    const t1 = [SV(FIRE), ML(8), SV(FIRE + 3), ML(25)][i], t2 = [T2, JK(DOR), T2 + 3, JK(DOR + 16)][i], off = [[-0.5, 0.4], [0.35, -0.25], [-0.15, 0.75], [0.6, 0.35]][i], near = [[0.2, 0.05], [-0.16, -0.12], [0.1, -0.24], [-0.06, 0.2]][i];
    const mark = (t: number) => { const late = t > t1 + 40, p = late ? loose.at(Math.max(UJ(AIR), Math.min(t, t2))) : him(Math.min(t, t1)), o = late ? near : off; return v(p.x + o[0], level(p.x, p.z), p.z + o[1]); };
    const up = (t: number) => Math.max(ramp(SV(-6 + i * 3), SV(FIRE - 7 + i), t) * (1 - ramp(t1 + 14, t1 + 30, t)), ramp(T2 - 40, T2 - 13, t) * (1 - ramp(t2 + 22, t2 + 44, t)));
    const g = aimRifle(stage, h, port + (i === 1 ? 70 : 0), 1e6, mark, up, { blade: 12 }); full.push(g);
    for (const t of [t1, t2]) { shots.push({ t, muzzle: g.muzzle, aim: (q) => world(mark(q)) }); h.kick(t, 'lean', -2.2, 3.2, 8).kick(t, 'twist', -6, 3, 8).look(t - 6, 'marah.1', 4).look(t + 6, 'kesal.2', 4); cue(t, 'tembakan', 0.9 + 0.1 * (i % 2)); HITS.push({ t: t + 1, at: () => world(mark(t)), dir: () => world(mark(t)).sub(g.muzzle(t)).normalize(), reach: t === t2 ? 2.1 : i % 2 ? 2.7 : 1.7 }); }
    note(h, t1, 'membidik', 'condong lewat pagar, ke air'); note(h, AS(6), 'mengisi senapan', 'satu peluru dari tas di pinggangnya');
    h.pose(t1 + 26, { bend: 9 }, 16, 'soft').pose(T2 - 42, { bend: 19 }, 16, 'soft').pose(t2 + 30, { bend: 9 }, 18, 'soft'); reload(h, g, AS(6 + [30, 6, 18, 0][i]), { slow: 1.15, clumsy: i % 2 ? 0.8 : 0 });
  });
  cue(SV(FIRE + 10), 'gema tembakan', 1); cue(T2 + 12, 'gema tembakan', 1);
  // Asapnya menggantung di depan pagar, menutup sungainya, lalu turun dan mengambang di atas air.
  const pile = (t: number, n: number, seed: number) => Array.from({ length: n }, (_, k) => { const a = (k * 0.618 + seed) % 1, b = (k * 0.383 + seed) % 1, c = (k * 0.271 + seed) % 1, e = (k * 0.147 + seed) % 1; return { t0: t / 24 + 0.25 + 1.5 * a, life: (c > 0.6 && c < 0.9 ? 6 : 9) + 5 * b, x: world(v(c < 0.86 ? -8.6 + 10.2 * c : 4.9 + 16 * (c - 0.86), 0, 0)).x, y: 1.5 - 2.6 * a, z: world(v(0, 0, 0.75 + 1.4 * b)).z, vx: 0.25 * (a - 0.5), vy: 0.2 - 0.62 * e, vz: 0.26 + 0.5 * e, r0: 0.5 + 0.5 * a, r1: 1.7 + 1.5 * b, alpha: 0.34, seed: a, drag: 0.09 }; });
  const river1 = (t: number, n: number, seed: number) => Array.from({ length: n }, (_, k) => { const a = (k * 0.618 + seed) % 1, b = (k * 0.383 + seed) % 1, c = (k * 0.271 + seed) % 1; return { t0: t / 24 + 4.2 + 2.4 * a, life: 10 + 8 * b, x: world(v(-9.5 + 9.6 * c, 0, 0)).x, y: LEVEL + 0.9 + 2.6 * a, z: world(v(0, 0, 5 + 7 * b)).z, vx: -0.12 * a, vy: -0.12 * a, vz: 0.42 + 0.3 * c, r0: 0.9 + 0.7 * a, r1: 1.9 + 1.1 * b, alpha: 0.36, seed: b, drag: 0.03 }; });
  // Sebagian berbalik ke muka mereka sendiri.
  const back = (t: number, n: number, seed: number) => Array.from({ length: n }, (_, k) => { const a = (k * 0.618 + seed) % 1, b = (k * 0.383 + seed) % 1, c = (k * 0.271 + seed) % 1; return { t0: t / 24 + 3.6 + 5.5 * a, life: 3 + 2.5 * b, x: world(v(-7.6 + 4.6 * c, 0, 0)).x, y: 1.05 + 0.9 * b, z: world(v(0, 0, 0.75 - 0.3 * a)).z, vx: 0.2 * (b - 0.5), vy: 0.1 * a, vz: -0.3 - 0.25 * c, r0: 0.2 + 0.2 * a, r1: 0.7 + 0.6 * b, alpha: 0.22, seed: a, drag: 0.05 }; });
  gunfire(stage, shots, { wind: [0.1, 0.06, 0.4], thick: 2.2, life: 8, seed: 9, floor: world(v(0, LEVEL, 0)).y + 0.02, bank: [...pile(SV(FIRE), 168, 0.13), ...back(SV(FIRE), 60, 0.21), ...river1(SV(FIRE), 40, 0.4), ...pile(T2, 60, 0.57)] });
  HITS.forEach((h) => fx.bullet(h.t, h.at, h.dir, { reach: h.reach }));
}
