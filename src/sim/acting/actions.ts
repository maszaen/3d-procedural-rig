/**
 * List gerakan: tiap gerakan orang dibuat sekali sebagai rumus, berpatokan ke bendanya, lalu dipakai di semua film. Cukup sebut siapa,
 * kapan, dan bendanya. Tangan mana, kaki mana dulu, di mana ia berdiri, dan ke mana matanya dipilih sendiri. Daftarnya `MOVES` di
 * bawah (juga di docs/katalog.md), pintu ada di doors.ts, jalan dan lari di travel.ts.
 *
 *   kneelDown(jack, f(20));                              // satu lutut dulu, baru yang kedua
 *   const batu = pickUp(jack, f(60), [3.2, 0.03, 1.1]);  // memungut dari tanah
 *   const lempar = throwFar(jack, batu.done, [30, 0, 4]);
 */
import * as T from 'three';
import { clamp, lerp } from '../mathx';
import { DIM } from '../dims';
import { bodily, standing, upright, type Beat, type Sole } from './bodily';
import type { Human, V3 } from './human';
import { sit } from './postures';
import { note, touchAt } from './moveList';

type Side = 'L' | 'R';
const other = (s: Side): Side => (s === 'L' ? 'R' : 'L'), sign = (s: Side) => (s === 'L' ? 1 : -1), KNEE = DIM.thigh + 0.055, SHIN = 0.402;
const vec = (p: V3 | T.Vector3) => (Array.isArray(p) ? new T.Vector3(...p) : p);
/** Titik ruang set dilihat dari badannya di frame `t`: [ke kirinya, tinggi, ke depannya]. */
const seenFrom = (h: Human, t: number, p: T.Vector3): V3 => { const n = standing(h, t), a = (n.yaw * Math.PI) / 180, dx = p.x - n.x, dz = p.z - n.z; return [dx * Math.cos(a) - dz * Math.sin(a), p.y - n.y, dx * Math.sin(a) + dz * Math.cos(a)]; };

export interface KneelOpts {
  /** Lutut yang turun lebih dulu. */
  first?: Side;
  /** `false` = berhenti setengah berlutut, satu lutut saja. */
  both?: boolean;
  /** Pinggulnya bergeser sejauh ini saat turun, meter: + = selangkah maju ke depan orangnya, − = mundur (di depannya ada meja). */
  drift?: number;
  /** 0 = tegak di atas lutut, 1 = duduk di atas tumitnya. */
  low?: number;
  /** Pelan (1,6) atau jatuh terduduk karena lemas (0,7). */
  slow?: number;
  /** Tangannya menahan di paha depan selagi turun. */
  brace?: boolean;
}
/** Berlutut: beratnya pindah ke satu kaki, lutut yang lain turun ke lantai, baru kaki depannya menyusul ke belakang. */
export function kneelDown(h: Human, t0: number, o: KneelOpts = {}) {
  const K = o.first ?? 'R', F = other(K), k = o.slow ?? 1, d = (o.drift ?? 0.24) * h.home.scale, xF = 0.09 * sign(F), xK = 0.085 * sign(K), a = (o.low ?? 0) * 58 * (Math.PI / 180), high = Math.cos(a) * DIM.thigh + 0.055, back = Math.sin(a) * DIM.thigh, T1 = 25 * k, both = o.both ?? true;
  const front: Sole = { at: [xF, DIM.ankleH, d + 0.35] }, tucked: Sole = { at: [xK, 0.125, d - SHIN], heel: 64 }, now = standing(h, t0), start = now[F].at[2], lunge = Math.abs(d + 0.35 - start) > 0.06;
  const beats: Beat[] = [
    { t: 5 * k, pelvis: [(lunge ? xK : xF) * 0.45, 0.925, d * 0.12], bend: 7 },
    { t: 13 * k, pelvis: [xF * 0.2, 0.79, d * 0.62], bend: 15, [F]: lunge ? front : undefined, [K]: { at: [xK, 0.09, now[K].at[2] - 0.02], heel: 30 } },
    { t: T1, pelvis: [0, KNEE, d], bend: 7, [K]: tucked },
  ];
  let end = T1 + 5 * k;
  if (both) {
    beats.push({ t: T1 + 5 * k, pelvis: [xK * 0.55, KNEE - 0.004, d], bend: 11 }, { t: T1 + 12 * k, pelvis: [xK * 0.6, KNEE, d + 0.01], bend: 13, [F]: { at: [xF, 0.13, d - 0.02], heel: 40, lift: 0.05 } }, { t: T1 + 20 * k, pelvis: [0, KNEE, d], bend: 6, [F]: { at: [xF, 0.115, d - SHIN - 0.02], heel: 72, lift: 0.02 } });
    end = T1 + 24 * k;
    if (a > 0) { beats.push({ t: end + 12 * k, pelvis: [0, high, d - back], bend: 4, L: { at: [0.085, 0.09, d - SHIN - 0.04], heel: 86 }, R: { at: [-0.085, 0.09, d - SHIN - 0.04], heel: 86 } }); end += 14 * k; }
  }
  beats.push({ t: end, bend: 4 });
  const run = bodily(h, t0, beats, { hold: true });
  if (o.brace ?? !both) touchAt(h, F, t0 + 9 * k, t0 + 18 * k, both ? t0 + T1 + 3 * k : t0 + end + 4, (t) => { const q = run.at(t), i = F === 'L' ? 0 : 1; return q.knee[i].clone().multiplyScalar(0.72).addScaledVector(q.axis, 0.0).multiplyScalar(h.home.scale).add(q.pelvis).add(new T.Vector3(0, 0.075, 0)); }, { out: 8 }).hand(t0 + 8 * k, F, 'santai', 8, { roll: 60, flex: 24 });
  note(h, t0, 'berlutut', both ? `lutut ${K === 'L' ? 'kiri' : 'kanan'} dulu, lalu dua-duanya` : `satu lutut (${K === 'L' ? 'kiri' : 'kanan'})`);
  return { from: t0, to: t0 + end, /** Lututnya menyentuh lantai: saat bunyinya. */ knees: both ? [t0 + T1, t0 + T1 + 20 * k] : [t0 + T1] };
}

/** Bergeser di atas kedua lututnya: mendekat ke tempat tidur (`far` +) atau mundur darinya (−), satu lutut demi satu lutut. */
export function kneeWalk(h: Human, t0: number, far: number, o: { slow?: number } = {}) {
  const now = standing(h, t0), k = o.slow ?? 1, [A, B]: Side[] = far > 0 ? ['L', 'R'] : ['R', 'L'], y = now.pelvis[1], to = (s: Side): Sole => ({ at: [now[s].at[0], now[s].at[1], now[s].at[2] + far], heel: now[s].heel, lift: 0.016 });
  bodily(h, t0, [{ t: 4 * k, pelvis: [-0.03 * sign(A), y, far * 0.12] }, { t: 9 * k, pelvis: [-0.02 * sign(A), y, far * 0.55], [A]: to(A) }, { t: 13 * k, pelvis: [0.03 * sign(A), y, far * 0.8], [B]: { at: now[B].at, heel: now[B].heel } }, { t: 19 * k, pelvis: [0, y, far], [B]: to(B) }, { t: 21 * k }], { hold: true });
  note(h, t0, 'bergeser di atas lutut', `${Math.round(Math.abs(far) * 100)} cm ${far > 0 ? 'maju' : 'mundur'}`);
  return { from: t0, to: t0 + 21 * k };
}
/**
 * Bangun dari berlutut: satu telapak maju dan menapak, badan condong ke atasnya, tangan menekan paha, lalu kaki belakangnya merapat.
 * `back` = di depannya ada tempat tidur atau meja: ia naik sambil mundur, dan telapak depannya yang ditarik kembali.
 */
export function standUp(h: Human, t0: number, o: { first?: Side; slow?: number; brace?: boolean; back?: boolean } = {}) {
  const now = standing(h, t0), k = o.slow ?? 1, planted = (['L', 'R'] as const).find((s) => now[s].at[2] > 0.12 && now[s].heel < 20), F = planted ?? o.first ?? 'L', K = other(F), xF = 0.085 * sign(F), xK = 0.085 * sign(K), up = planted ? 0 : 13 * k, z = planted ? now[F].at[2] : 0.33;
  const beats: Beat[] = [];
  if (!planted) beats.push({ t: 5 * k, pelvis: [xK * 0.6, KNEE + 0.01, -0.01], bend: 12 }, { t: up, pelvis: [xK * 0.2, KNEE + 0.01, 0.02], bend: 10, [F]: { at: [xF, DIM.ankleH, z], heel: 0, lift: 0.13 } });
  if (o.back) beats.push(
    { t: up + 7 * k, pelvis: [xF * 0.3, KNEE + 0.02, 0.04], bend: 30, [K]: { at: [xK, 0.13, -SHIN + 0.04], heel: 56 } },
    { t: up + 15 * k, pelvis: [xF * 0.45, 0.69, 0.03], bend: 27, [K]: { at: [xK, 0.13, -SHIN + 0.12], heel: 44, lift: 0.02 } },
    { t: up + 24 * k, pelvis: [xK * 0.2, 0.88, -0.06], bend: 10, [K]: { at: [xK, DIM.ankleH, -0.16], heel: 4, lift: 0.04 } },
    { t: up + 33 * k, ...upright({ s: h.home.scale, ahead: -0.1 }), [K]: { at: [xK, DIM.ankleH, -0.14], heel: 0 }, [F]: { at: [xF, DIM.ankleH, -0.14], heel: 0, lift: 0.05 } },
  );
  else beats.push(
    { t: up + 7 * k, pelvis: [xF * 0.3, KNEE + 0.02, 0.1], bend: 34, [K]: { at: [xK, 0.13, -SHIN + 0.02], heel: 56 } },
    { t: up + 14 * k, pelvis: [xF * 0.55, 0.69, z - 0.1], bend: 34, [K]: { at: [xK, 0.16, -SHIN + 0.08], heel: 62 } },
    { t: up + 23 * k, pelvis: [xF * 0.45, 0.885, z + 0.02], bend: 13, [K]: { at: [xK, 0.1, z - 0.16], heel: 26, lift: 0.05 } },
    { t: up + 31 * k, ...upright({ s: h.home.scale, ahead: z + 0.03 }), [F]: { at: [xF, DIM.ankleH, z], heel: 0 }, [K]: { at: [xK, DIM.ankleH, z], heel: 0, lift: 0.02 } },
  );
  const end = up + (o.back ? 36 : 34) * k, run = bodily(h, t0, [...beats, { t: end }]);
  if (o.brace ?? true) touchAt(h, F, t0 + up, t0 + up + 7 * k, t0 + up + 14 * k, (t) => { const q = run.at(t), i = F === 'L' ? 0 : 1; return q.knee[i].clone().multiplyScalar(0.8 * h.home.scale).add(q.pelvis).add(new T.Vector3(0, 0.07, 0)); }, { out: 8 }).hand(t0 + up, F, 'santai', 8, { roll: 60, flex: 24 });
  note(h, t0, 'bangun berdiri', `bertumpu di kaki ${F === 'L' ? 'kiri' : 'kanan'}`);
  return { from: t0, to: t0 + end };
}

/**
 * Bot di atas meja lalu turun ke lantai. Ia menolak tepi mejanya dengan tumit, kursinya terdorong mundur sejauh `slide`, dan kedua kakinya
 * turun nyaris lurus satu per satu di depan meja, jadi lututnya hanya menekuk sedikit. Kursinya digerakkan bersama `slide(t)`.
 */
export function bootsDown(h: Human, t0: number, o: { first?: Side; slide?: number; slow?: number; /** jarak telapaknya dari pinggul sesudah duduk biasa */ rest?: number } = {}) {
  const now = standing(h, t0), k = o.slow ?? 1, back = o.slide ?? 0.17, high = now.pelvis[1], A = o.first ?? 'L', B = other(A), away = 6 * k, beats: Beat[] = [
    { t: 3 * k, pelvis: [0, high, 0], bend: now.bend - 3 },
    { t: 11 * k, pelvis: [0, high, -back], bend: now.bend + 4 }, { t: 21 * k, pelvis: [0, high, -back], bend: 5 }, { t: 30 * k, pelvis: [0, high, -back], bend: 13 },
  ];
  const leg = (s: Side, late: number) => {
    const p = now[s], x = 0.1 * sign(s), edge = p.at[2] - 0.17, far = 0.62 * h.home.scale - back;
    const list: Array<[number, V3, number]> = [[away + late, [p.at[0], p.at[1] + 0.03, p.at[2] - 0.06], p.heel], [away + late + 3.5 * k, [x, p.at[1] - 0.02, edge], p.heel], [away + late + 8 * k, [x, 0.36, Math.min(edge, far + 0.06)], -40], [away + late + 12 * k, [x, DIM.ankleH + 0.012, far], -20], [away + late + 15 * k, [x, DIM.ankleH, far], 0], [away + late + 26 * k, [x, DIM.ankleH, (o.rest ?? 0.4) - back], 0]];
    for (const [t, at, heel] of list) beats.push({ t, [s]: { at, heel, lift: 0.012 } });
    return t0 + away + late + 12 * k;
  };
  const heels = [leg(A, 0), leg(B, 5 * k)], end = away + 32 * k;
  beats.push({ t: end });
  bodily(h, t0, beats, { hold: true, arms: 0.2 });
  note(h, t0, 'menurunkan kaki dari meja', `kursi mundur ${Math.round(back * 100)} cm, kaki ${A === 'L' ? 'kiri' : 'kanan'} dulu`);
  return { from: t0, to: t0 + end, /** Tumitnya menghantam lantai. */ heels, /** Mundurnya kursi di frame `t`, meter. */ slide: (t: number) => { const u = clamp((t - t0 - 3 * k) / (8 * k), 0, 1); return back * u * u * (3 - 2 * u); } };
}
/** Bangun dari duduk: telapaknya ditarik ke bawah lututnya, badannya condong dulu ke depan, baru pinggulnya naik. */
export function getUp(h: Human, t0: number, o: { /** 1 = biasa, 0,6 = terlonjak */ slow?: number } = {}) {
  const now = standing(h, t0), k = o.slow ?? 1, high = now.pelvis[1], z = Math.min(0.3, Math.max(0.12, (now.L.at[2] + now.R.at[2]) / 2 - 0.12)), foot = (s: Side): Sole => ({ at: [0.1 * sign(s), DIM.ankleH, z + 0.03 * sign(s)], heel: 0, lift: 0.025 });
  bodily(h, t0, [
    { t: 6 * k, pelvis: [0, high, 0.05], bend: 30, L: foot('L') }, { t: 9 * k, pelvis: [0, high + 0.03, z * 0.45], bend: 38, R: foot('R') },
    { t: 15 * k, pelvis: [0, (high + 0.93) / 2 + 0.05, z * 0.85], bend: 27 }, { t: 21 * k, pelvis: [0, 0.9, z + 0.02], bend: 8 }, { t: 27 * k, ...upright({ s: h.home.scale, ahead: z + 0.033 }) }, { t: 30 * k },
  ], { arms: 0.5 });
  note(h, t0, 'bangun dari duduk', k < 0.8 ? 'terlonjak' : 'biasa');
  return { from: t0, to: t0 + 28 * k };
}

/**
 * Duduk di bangku atau kursi di belakangnya: badannya condong dulu, pinggulnya mencari dudukannya, beratnya turun, lalu ia tegak.
 * Ia sudah berdiri sejauh `back` di depan dudukan setinggi `seat` meter, membelakanginya. `rest` = bungkuknya sesudah duduk.
 */
export function sitDown(h: Human, t0: number, o: { seat: number; back?: number; wide?: number; rest?: number; slow?: number }) {
  const k = o.slow ?? 1, down = sit(h, o), hip = h.get('hip', t0);
  h.pose(t0, { bend: 26, hp: -4, hip: hip + (down.hip! - hip) * 0.22, oz: down.oz! * 0.34, stance: o.wide ?? 0.12 }, 9 * k, 'soft').pose(t0 + 9 * k, { ...down, bend: 33 }, 12 * k, 'soft').pose(t0 + 21 * k, { bend: o.rest ?? 14, hp: 0 }, 13 * k, 'soft');
  note(h, t0, 'duduk', `dudukan ${Math.round(o.seat * 100)} cm`);
  return { from: t0, to: t0 + 34 * k, /** Beratnya sampai di dudukannya: saat bunyinya. */ down: t0 + 20 * k };
}

/** Memungut benda kecil dari lantai: satu kaki mundur, badan turun dengan lutut, tangan yang terdekat mengambilnya. */
export function pickUp(h: Human, t0: number, at: V3 | T.Vector3, o: { hand?: Side; slow?: number; /** tetap jongkok sesudahnya */ stay?: boolean } = {}) {
  const p = vec(at), n = seenFrom(h, t0, p), k = o.slow ?? 1, side = o.hand ?? (n[0] > 0.04 ? 'L' : 'R'), K = side, F = other(K), now = standing(h, t0), xK = now[K].at[0], xF = now[F].at[0] + 2.8 * clamp(n[0] - 0.22 * sign(side), -0.14, 0.14), z = clamp(n[2] - 0.3, -0.16, 0.2), low = 0.405 * h.home.scale, T1 = 17 * k;
  const beats: Beat[] = [{ t: 5 * k, pelvis: [xF * 0.4, Math.min(now.pelvis[1], 0.86), z * 0.2], bend: 16 }, { t: T1, pelvis: [xF * 0.35, low, z - 0.04], bend: 48, twist: -8 * sign(side), [K]: { at: [xK, 0.115, now[K].at[2] - 0.24], heel: 46 } }, { t: T1 + 5 * k, pelvis: [xF * 0.35, low, z - 0.04], bend: 50 }];
  const grab = t0 + T1 + 2 * k;
  if (!o.stay) beats.push({ t: T1 + 13 * k, pelvis: [xF * 0.4, 0.76, z * 0.5], bend: 24 }, { t: T1 + 23 * k, ...upright({ s: h.home.scale, ahead: 0.02 }), [F]: { at: now[F].at, heel: 0 }, [K]: { at: [xK, DIM.ankleH, now[K].at[2]], heel: 0 } });
  const end = o.stay ? T1 + 8 * k : T1 + 26 * k;
  beats.push(o.stay ? { t: end, pelvis: [xF * 0.35, low + 0.03, z - 0.04], bend: 26 } : { t: end });
  bodily(h, t0, beats, { hold: o.stay });
  touchAt(h.gaze(t0 - 3, () => p, 0.8, 6), side, t0 + 8 * k, grab, grab + 2 * k, () => p.clone().add(new T.Vector3(0, 0.008, 0)), { out: 9 * k, by: 'pinch' }).hand(t0 + 5 * k, side, 'buka', 8, { roll: 14, flex: 10 }).hand(grab - 2, side, 'cubit', 4, { roll: 14, flex: 16 });
  h.gaze(grab + 4 * k, null, 0, 8);
  note(h, t0, 'memungut dari lantai', `tangan ${side === 'L' ? 'kiri' : 'kanan'}`);
  return { from: t0, to: t0 + end, hand: side, grab };
}

/** Melempar jauh lewat atas bahu: lengannya ditarik ke belakang, kaki seberangnya melangkah ke sasaran, pinggul berputar dulu, baru lengannya. */
export function throwFar(h: Human, t0: number, to: V3 | T.Vector3, o: { hand?: Side; /** 0,5 = pelan dan rendah, 1 = sekuat tenaga */ power?: number } = {}) {
  const side = o.hand ?? 'R', F = other(side), sd = sign(side), w = o.power ?? 0.8, now = standing(h, t0), n = seenFrom(h, t0, vec(to)), aim = (Math.atan2(n[0], n[2]) * 180) / Math.PI, dir: V3 = [Math.sin((aim * Math.PI) / 180), 0, Math.cos((aim * Math.PI) / 180)], step = 0.2 + 0.22 * w, hip = Math.min(now.pelvis[1], 0.93);
  // Hadap menyamping dulu: bahu seberang tangannya mengarah ke sasaran.
  const turn0 = aim + 55 * sd, place = (s: Side, a: number, ahead: number): V3 => { const r = (a * Math.PI) / 180, l = 0.09 * sign(s); return [Math.cos(r) * l + dir[0] * ahead, DIM.ankleH, -Math.sin(r) * l + dir[2] * ahead]; };
  const release = 19, beats: Beat[] = [
    { t: 11, pelvis: [-dir[0] * 0.06, hip - 0.03, -dir[2] * 0.06], bend: -5 * w, twist: 16 * sd * w, turn: turn0, [side]: { at: place(side, turn0, -0.06), turn: turn0, lift: 0.03 }, [F]: { at: [now[F].at[0], DIM.ankleH + 0.03, now[F].at[2]], heel: 24 } },
    { t: 16, pelvis: [dir[0] * step * 0.4, hip - 0.05, dir[2] * step * 0.4], bend: 2, turn: turn0 * 0.45 + aim * 0.55, [F]: { at: place(F, aim, step), turn: aim, lift: 0.07 } },
    { t: release, pelvis: [dir[0] * step * 0.72, hip - 0.04, dir[2] * step * 0.72], bend: 12 * w, twist: -14 * sd * w, turn: aim, [side]: { at: [place(side, turn0, -0.06)[0], 0.09, place(side, turn0, -0.06)[2]], heel: 36, turn: aim } },
    { t: 25, pelvis: [dir[0] * step, hip - 0.05, dir[2] * step], bend: 24 * w, twist: -26 * sd * w, turn: aim - 6 * sd },
    { t: 38, pelvis: [dir[0] * step * 0.96, 0.945, dir[2] * step * 0.96], bend: 0, twist: 0, turn: aim, [side]: { at: place(side, aim, step - 0.03), turn: aim, heel: 0 } },
  ];
  bodily(h, t0, beats, { in: 5, arms: [side === 'L' ? 0 : 0.35, side === 'R' ? 0 : 0.35] });
  // Lengannya: ke belakang kepala, siku memimpin, lalu melecut.
  h.pose(t0 + 1, { [side]: [0.32, 0.2, -0.42] } as never, 10, 'soft').pose(t0 + 13, { [side]: [0.4, 0.62, -0.3] } as never, 4, 'soft').pose(t0 + 16.4, { [side]: [0.22, 0.86, 0.34] } as never, 2.6, 'line' as never).pose(t0 + release, { [side]: [0.02, 0.2, 0.92] } as never, 2.2, 'line' as never).pose(t0 + release + 2.4, { [side]: [-0.24, -0.62, 0.6] } as never, 5, 'soft').pose(t0 + 29, { [side]: [0.091, -0.989, 0.036] } as never, 10, 'soft');
  h.pose(t0 + 4, { [F]: [0.36, 0.02, 0.62] } as never, 9, 'soft').pose(t0 + 17, { [F]: [0.3, -0.55, -0.1] } as never, 6, 'soft').pose(t0 + 28, { [F]: [0.091, -0.989, 0.036] } as never, 10, 'soft');
  h.hand(t0, side, 'cubit', 6).hand(t0 + release - 0.5, side, 'buka', 3).hand(t0 + 29, side, 'santai', 8).gaze(t0, () => vec(to), 0.95, 7);
  note(h, t0, 'melempar jauh', `tangan ${side === 'L' ? 'kiri' : 'kanan'}`);
  return { from: t0, to: t0 + 38, hand: side, /** Bendanya lepas dari tangan. */ release: t0 + release };
}

/** Mengetuk pintu atau dinding di titik `at` dengan buku jari. Kembaliannya frame tiap ketukan. */
export function knock(h: Human, t0: number, at: V3 | T.Vector3, o: { hand?: Side; times?: number; /** jarak antar ketukan, frame */ every?: number; hard?: number } = {}) {
  const p = vec(at), n = seenFrom(h, t0, p), side = o.hand ?? (n[0] > 0.02 ? 'L' : 'R'), many = o.times ?? 3, every = o.every ?? 6, reach = 10, hits = Array.from({ length: many }, (_, i) => t0 + reach + i * every), last = hits[many - 1], a = (standing(h, t0).yaw * Math.PI) / 180, back = new T.Vector3(-Math.sin(a), 0, -Math.cos(a)), hard = o.hard ?? 1;
  const away = (t: number) => { let m = 1; for (const q of hits) m = Math.min(m, Math.abs(t - q) / (every * 0.5)); return 0.01 + 0.055 * hard * Math.sin(Math.min(1, m) * Math.PI * 0.5); };
  touchAt(h, side, t0, t0 + reach - 1, last + 2, (t) => p.clone().addScaledVector(back, 0.055 + away(t)).add(new T.Vector3(0, 0.03 * (away(t) - 0.01) / 0.055, 0)));
  h.hand(t0, side, 'kepal', 7, { roll: 8, flex: -8 });
  for (const q of hits) h.wrist(q - every * 0.45, side, { flex: -22 }, every * 0.3).wrist(q - 1.2, side, { flex: 14 }, 1.4).kick(q, 'hp', -0.9 * hard, 4, 3);
  h.hand(last + 3, side, 'santai', 9).gaze(t0 - 2, () => p, 0.7, 7);
  note(h, t0, 'mengetuk', `${many} kali, tangan ${side === 'L' ? 'kiri' : 'kanan'}`);
  return { from: t0, to: last + 10, hits, hand: side };
}

/**
 * Menyambar benda dari meja sambil berdiri di seberangnya: badannya rebah ke depan sejauh yang perlu, satu tangan menahan di tepi meja,
 * tangan yang lain langsung ke bendanya, lalu tegak lagi. `room` = pinggulnya boleh maju sejauh ini, meter. `brace` = tempat tangan penahannya.
 */
export function snatch(h: Human, t0: number, at: V3 | T.Vector3, o: { hand?: Side; room?: number; brace?: V3 | T.Vector3; slow?: number } = {}) {
  const p = vec(at), n = seenFrom(h, t0, p), now = standing(h, t0), s = h.home.scale, side = o.hand ?? (n[0] > 0.04 ? 'L' : 'R'), sd = sign(side), k = o.slow ?? 1, hip = now.pelvis[1], turn = -16 * sd, up = (DIM.torsoLen - DIM.shoulderDrop) * s, half = DIM.shoulderHalf * s;
  let bend = 12, ahead = 0, low = hip;
  for (; bend < 76; bend += 2) {
    const u = bend / 76, a = (bend * Math.PI) / 180;
    ahead = Math.min(o.room ?? 0.2, (o.room ?? 0.2) * 1.5 * u); low = hip - 0.07 * u;
    if (Math.hypot(n[0] - sd * half, n[1] - low - up * Math.cos(a), n[2] - ahead - up * Math.sin(a) - half * 0.27) < 0.47 * s) break;
  }
  const grab = t0 + 11 * k, back = t0 + 25 * k, F = other(side), step = ahead > 0.24 ? ahead * 0.85 : 0;
  bodily(h, t0, [
    { t: 4 * k, pelvis: [0, hip - 0.03, 0.02], bend: Math.max(now.bend, 10), twist: 0 },
    { t: 11 * k, pelvis: [0, low, ahead], bend, twist: turn, [F]: { at: [now[F].at[0], now[F].at[1], now[F].at[2] + step], heel: 0, lift: 0.04 }, [side]: { at: now[side].at, heel: 24 * (bend / 76) } }, { t: 14 * k, pelvis: [0, low, ahead], bend, twist: turn },
    { t: 25 * k, ...upright({ s, ahead: 0.03 + step }) },
  ], { arms: 0.3 });
  touchAt(h, side, t0 + 1, grab, grab + 2, () => p, { by: 'pinch', out: 8 }).hand(t0 + 1, side, 'cubit', 8 * k, { roll: 40, flex: 26 });
  if (o.brace) { const b = vec(o.brace); touchAt(h, other(side), t0 + 3, t0 + 10 * k, t0 + 16 * k, () => b, { out: 8 }).hand(t0 + 3, other(side), 'rata', 7, { roll: 30, flex: 0 }).hand(t0 + 18 * k, other(side), 'santai', 9); }
  h.gaze(t0 - 5, () => p, 0.95, 6);
  note(h, t0, 'menyambar dari meja', `tangan ${side === 'L' ? 'kiri' : 'kanan'}, membungkuk ${bend} derajat`);
  return { from: t0, grab, to: back, hand: side };
}

/** Dada (atau punggung) orang itu, di ruang set `h`. */
const stagePoint = (h: Human, who: Human, t: number, face: number) => { const p = who.part('chest', t, [0, -0.1, -0.125 * face]); return h.space ? p.applyMatrix4(h.space(t).clone().invert()) : p; };
/** Mendorong orang dengan kedua tangan: badan yang mendorong, lengannya hanya meneruskan. */
export function shove(h: Human, who: Human, t0: number, o: { /** titik tumpunya di badan orang itu: `back` punggung, `front` dada (berhadapan), `arm` lengan atasnya */ on?: 'back' | 'front' | 'arm'; hard?: number; hands?: Side | 'both'; /** sejauh apa ia ikut melangkah, meter. Di bawah 8 cm kedua kakinya tetap di tempat: hanya badannya yang condong, misalnya melewati palang */ step?: number; /** frame telapaknya masih menempel sesudah mendorong */ keep?: number } = {}) {
  const w = o.hard ?? 1, far = o.step ?? 0.24 * w, stay = far < 0.08, hit = t0 + 9, now = standing(h, t0), end = 32, both = (o.hands ?? 'both') === 'both', use: Side[] = both ? ['L', 'R'] : [o.hands as Side], hip = now.pelvis[1], xL = now.L.at[0], xR = now.R.at[0], face = o.on === 'front' ? -1 : 1;
  // Di frame tangannya sampai, dadanya masih sejauh lengan yang setengah menekuk. Lengannya baru lurus selagi orangnya terdorong.
  const p = seenFrom(h, t0, stagePoint(h, who, t0, face)), touch = clamp(p[2] - 0.5 * h.home.scale, -0.06, Math.max(0.05, far * 0.8));
  bodily(h, t0, [
    { t: 4, pelvis: [0, hip - 0.05, Math.min(-0.03, touch) - 0.03 * w], bend: -5 * w, L: now.L },
    { t: 9, pelvis: [0, hip - 0.08, touch], bend: 11 * w }, { t: 13, pelvis: [0, hip - 0.09, touch + 0.05], bend: (stay ? 24 : 17) * w, L: stay ? now.L : { at: [xL, now.L.at[1], far + 0.12], lift: 0.05 }, R: { at: now.R.at, heel: 0 } },
    { t: 19, pelvis: [0, hip - 0.07, lerp(touch + 0.05, far, 0.6)], bend: 14 * w, R: { at: [xR, 0.09, now.R.at[2]], heel: 26 } },
    { t: 26, pelvis: [0, hip - 0.03, far], bend: 6 * w, L: stay ? now.L : { at: [xL, now.L.at[1], far + 0.12] } },
    { t: end, ...upright({ s: h.home.scale, ahead: far + 0.03 }) },
  ], { arms: 0.2 });
  for (const s of use) {
    const sd = sign(s) * face;
    touchAt(h, s, t0 + 1, hit, hit + (o.keep ?? 5), (t) => who.part('chest', t, o.on === 'arm' ? [0.17 * sd, -0.12, -0.02] : [0.075 * sd, -0.1, -0.125 * face]), { space: 'world', out: 9 });
    h.hand(t0, s, 'buka', 6, { roll: 0, flex: -52 }).hand(hit + 9, s, 'santai', 9);
  }
  h.gaze(t0 - 3, (t) => who.headAt(t), 0.8, 6);
  note(h, t0, 'mendorong', `${who.id}, ${o.on === 'front' ? 'di dada, ' : ''}${both ? 'dua tangan' : 'satu tangan'}`);
  return { from: t0, to: t0 + end, hit };
}

/**
 * Mendorong orang sambil tetap berlari: kedua lengannya terkokang di depan dada, lurus tepat saat kena di frame `hit`, lalu mengikuti
 * orangnya sebentar. Kakinya tetap milik larinya. Yang didorong jatuh dengan `fallLimp`.
 */
export function ram(h: Human, who: Human, hit: number, o: { /** mulai mengangkat tangan sekian frame sebelumnya */ ready?: number; /** masih menempel sesudah kena */ keep?: number; high?: number } = {}) {
  const ready = o.ready ?? 11, keep = o.keep ?? 3, y = o.high ?? -0.1;
  for (const s of ['L', 'R'] as const) {
    const sd = sign(s), mine = (t: number) => h.part('chest', t, [0.13 * sd, -0.13, 0.27]);
    // Titik kenanya di badan orang itu diambil sebelum ia terlempar, supaya tangannya tidak ditarik ikut jatuh.
    const his = (t: number) => { const c = h.part('chest', t, [0.15 * sd, -0.05, 0]); return c.add(who.part('chest', Math.min(t, hit), [-0.075 * sd, y, 0.125]).sub(c).clampLength(0, 0.6 * h.home.scale)); };
    h.pin(s, hit - ready, hit + 0.5 + keep * 3, (t) => { const u = clamp((t - hit + 4) / 4, 0, 1); return t <= hit ? mine(t).lerp(his(t), u * u) : h.part('chest', t, [0.1 * sd, -0.14, 0.52]); }, { in: ready - 5, out: keep * 3, space: 'world', by: 'palm' });
    h.hand(hit - ready, s, 'buka', 6, { roll: 0, flex: -52 }).hand(hit + keep + 4, s, 'kepal', 8);
  }
  // Bahunya menghadap orang itu, juga kalau larinya sudah mulai membelok.
  const a = h.part('pelvis', hit), b = who.part('pelvis', hit), off = (Math.atan2(b.x - a.x, b.z - a.z) * 180) / Math.PI - h.get('yaw', hit), aim = clamp(((off + 540) % 360) - 180, -48, 48);
  h.pose(hit - 9, { bend: 7, twist: aim }, 9, 'soft').pose(hit, { bend: 17 }, 4, 'pop').pose(hit + 8, { bend: 0, twist: 0 }, 14, 'soft');
  h.gaze(hit - ready, (t) => who.headAt(Math.min(t, hit)), 0.8, 6);
  note(h, hit - ready, 'mendorong sambil lari', who.id);
  return { from: hit - ready, to: hit + keep + 10, hit };
}

/**
 * Terdorong: dadanya terlempar lebih dulu, baru kakinya mengejar dua langkah pendek dan menahan. `way` = arah terdorongnya, derajat
 * dari hadapnya: 0 ke depan, 180 mundur karena didorong di dada.
 */
export function stumble(h: Human, t0: number, o: { far?: number; way?: number; /** menolak: condong melawan dorongannya sesudahnya */ resist?: number; first?: Side } = {}) {
  const d = o.far ?? 0.34, a = ((o.way ?? 0) * Math.PI) / 180, l = Math.sin(a) * d, z = Math.cos(a) * d, now = standing(h, t0), hip = now.pelvis[1], r = o.resist ?? 0.5, g = clamp(d / 0.34, 0.65, 1.35), along = Math.cos(a), across = Math.sin(a), A = o.first ?? 'R', B = other(A), at = (s: Side, k: number, lift = 0.05): Sole => ({ at: [now[s].at[0] + l * k, DIM.ankleH * h.home.scale, now[s].at[2] + z * k], lift });
  bodily(h, t0, [
    { t: 3, pelvis: [l * 0.22, hip - 0.012, z * 0.22], bend: 11 * g * along, side: 9 * g * across, [A]: now[A] },
    { t: 8, pelvis: [l * 0.66, hip - 0.045, z * 0.66], bend: 14 * g * along, side: 12 * g * across, [A]: at(A, 1.12), [B]: now[B] },
    { t: 14, pelvis: [l * 0.97, hip - 0.06, z * 0.97], bend: 3 * g * along, side: 2 * across, [B]: at(B, 1), [A]: at(A, 1.12, 0) },
    { t: 20, pelvis: [l * 0.97, hip - 0.035, z * 0.97], bend: -8 * r * along, side: -6 * r * across, [A]: at(A, 1, 0.025) },
    { t: 30, pelvis: [l, Math.max(hip, 0.965 * (DIM.ankleH + DIM.L) * h.home.scale), z], bend: 0, side: 0 },
  ]);
  note(h, t0, 'terdorong', `${Math.round(d * 100)} cm ${Math.abs(o.way ?? 0) > 90 ? 'mundur' : 'maju'}`);
  return { from: t0, to: t0 + 30 };
}

/**
 * Selangkah ke mana pun sambil tetap menghadap ke depan: mundur dari meja, menyamping memberi jalan. Beratnya pindah dulu ke kaki yang
 * tinggal, kaki yang lain melangkah, badannya ikut, lalu kaki yang tinggal menyusul rapat. `way` = arahnya, derajat dari hadapnya:
 * 0 maju, 90 ke kirinya, 180 mundur; atau sebut saja titiknya dengan `to`. `quick` = 1 tenang, 1,5 tergesa. Jalan yang lebih jauh dari setengah meter milik `travel`.
 */
export function stepAside(h: Human, t0: number, o: { to?: [number, number]; way?: number; far?: number; quick?: number; first?: Side; /** seberapa lengannya ikut melangkah. Bawaan: satu langkah tenang tidak menggerakkannya */ arms?: number } = {}) {
  const now = standing(h, t0), yaw = (now.yaw * Math.PI) / 180, dx = o.to ? o.to[0] - now.x : 0, dz = o.to ? o.to[1] - now.z : 0;
  const d = o.to ? Math.hypot(dx, dz) : (o.far ?? 0.3), a = o.to ? Math.atan2(dx * Math.cos(yaw) - dz * Math.sin(yaw), dx * Math.sin(yaw) + dz * Math.cos(yaw)) : ((o.way ?? 180) * Math.PI) / 180;
  const l = Math.sin(a) * d, z = Math.cos(a) * d, k = 1 / (o.quick ?? 1), hip = now.pelvis[1], s = h.home.scale;
  const A = o.first ?? (l < -0.05 ? 'R' : 'L'), B = other(A), on = -sign(A) * 0.055 * s, at = (q: Side, lift = 0.05): Sole => ({ at: [now[q].at[0] + l, now[q].at[1], now[q].at[2] + z], turn: now[q].turn, lift });
  const lean = Math.cos(a), t = (n: number) => Math.round(n * k), end = t(27);
  bodily(h, t0, [
    { t: t(5), pelvis: [on + l * 0.12, hip - 0.016, z * 0.12], bend: 3 * lean, [A]: now[A] },
    { t: t(12), pelvis: [l * 0.52, hip - 0.024, z * 0.52], bend: 4 * lean, [A]: at(A, 0.06), [B]: now[B] },
    { t: t(20), pelvis: [l * 0.96 - on * 0.4, hip - 0.012, z * 0.96], bend: 1.5 * lean, [A]: at(A, 0), [B]: at(B) },
    { t: end, pelvis: [l, hip, z], bend: 0 },
  ], { arms: o.arms ?? ((o.quick ?? 1) > 1.3 ? 1 : 0) });
  note(h, t0, 'selangkah', `${Math.round(d * 100)} cm ${Math.abs(l) > Math.abs(z) ? 'ke samping' : z < 0 ? 'mundur' : 'maju'}`);
  return { from: t0, to: t0 + end };
}

/** Kedua tangan bertaut di depan perutnya: menunggu, cemas, menahan diri. `high` = naik sekian meter (di dada 0,2). `wring` = jari-jarinya saling meremas. */
export function claspHands(h: Human, t0: number, t1: number, o: { high?: number; wring?: number; in?: number; out?: number } = {}) {
  const into = o.in ?? 16, out = o.out ?? 16, rub = (t: number, k: number) => (o.wring ?? 0) * 0.011 * Math.sin((t - t0) * 0.21 + (k > 0 ? 0 : 1.9));
  for (const [side, k] of [['L', 1], ['R', -1]] as const) {
    h.pin(side, t0, t1, (t) => h.part('chest', t, [0.03 * k + rub(t, k), -0.385 + (o.high ?? 0) + (k > 0 ? 0 : 0.022), 0.205 + (k > 0 ? 0 : 0.034)]), { space: 'world', in: into, out, by: 'palm' });
    h.hand(t0, side, 'genggam', into, { roll: 14, flex: 8 }).hand(t1, side, 'santai', out);
  }
  note(h, t0, 'tangan bertaut', o.wring ? 'saling meremas' : o.high && o.high > 0.1 ? 'di dada' : 'di depan perut');
  return { from: t0, to: t1 };
}

/**
 * Limbung di tepi: beratnya lewat ke luar tumpuannya, ia terlipat ke arah sebaliknya untuk menariknya kembali, sekali lagi lebih kecil,
 * lalu diam. `way` = arah jurangnya, derajat dari hadapnya (180 = di belakangnya).
 */
export function teeter(h: Human, t0: number, o: { way?: number; much?: number } = {}) {
  const w = o.much ?? 1, a = ((o.way ?? 180) * Math.PI) / 180, l = Math.sin(a), z = Math.cos(a), now = standing(h, t0), hip = now.pelvis[1], tip = (k: number): Pick<Beat, 'L' | 'R'> => ({ L: { at: [now.L.at[0], now.L.at[1] + (z > 0 ? 0.045 : 0.012) * Math.abs(k), now.L.at[2]], heel: 17 * k * z }, R: { at: [now.R.at[0], now.R.at[1] + (z > 0 ? 0.045 : 0.012) * Math.abs(k), now.R.at[2]], heel: 17 * k * z } });
  bodily(h, t0, [
    { t: 7, pelvis: [l * 0.075 * w, hip - 0.015, z * 0.075 * w], bend: 11 * z * w, side: 9 * l * w, ...tip(w) },
    { t: 13, pelvis: [l * 0.06 * w, hip - 0.1 * w, z * 0.06 * w], bend: -27 * z * w, side: -15 * l * w, ...tip(0.7 * w) },
    { t: 21, pelvis: [-l * 0.03 * w, hip - 0.075 * w, -z * 0.03 * w], bend: -17 * z * w, side: -8 * l * w, L: { at: now.L.at, heel: 0 }, R: { at: now.R.at, heel: 0 } },
    { t: 29, pelvis: [l * 0.02 * w, hip - 0.03, z * 0.02 * w], bend: 4 * z * w, side: 3 * l * w },
    { t: 38, pelvis: [0, hip - 0.012, 0], bend: -2 * z, side: 0 }, { t: 46, pelvis: [0, hip, 0], bend: 0 },
  ]);
  note(h, t0, 'limbung di tepi', z < -0.5 ? 'jurang di belakangnya' : z > 0.5 ? 'jurang di depannya' : 'jurang di sampingnya');
  return { from: t0, to: t0 + 46, /** Paling jauh keluar. */ peak: t0 + 8 };
}

/**
 * Melangkahi palang, pagar rendah, atau batang kayu di depannya, satu kaki demi satu kaki. `ahead` = jaraknya dari pinggul sekarang,
 * `high` = tinggi sisi atasnya dari lantai. Pinggulnya sudah di atas palang sebelum kaki belakangnya menyusul.
 */
export function stepOver(h: Human, t0: number, o: { ahead: number; high: number; first?: Side; slow?: number }) {
  const k = o.slow ?? 1, now = standing(h, t0), s = h.home.scale, hip = now.pelvis[1], A = o.first ?? 'R', B = other(A), a = o.ahead, xA = now[A].at[0], xB = now[B].at[0], up = o.high + 0.11 * s, over = a + 0.27 * s, flat = DIM.ankleH * s, tall = Math.max(hip, (DIM.ankleH + DIM.L) * 0.99 * s);
  // Kaki yang menyeberang ditekuk tinggi, lalu diturunkan nyaris lurus di seberang palangnya.
  bodily(h, t0, [
    { t: 5 * k, pelvis: [xB * 0.7, tall, a * 0.08], bend: 5, side: -3 * sign(A), [A]: { ...now[A], heel: 18 } },
    { t: 11 * k, pelvis: [xB * 0.85, tall, a * 0.34], bend: 9, side: -4 * sign(A), [A]: { at: [xA, up, a - 0.13 * s], heel: 8, lift: 0.04 } },
    { t: 15 * k, pelvis: [xB * 0.6, tall - 0.01, a * 0.58], bend: 8, [A]: { at: [xA, up + 0.01, a + 0.15 * s], heel: -6, lift: 0.02 }, [B]: now[B] },
    { t: 20 * k, pelvis: [xA * 0.2, tall - 0.05, a * 0.86], bend: 11, [A]: { at: [xA, flat, over], heel: 0, lift: 0 }, [B]: { at: [xB, 0.1, Math.min(now[B].at[2], a - 0.24 * s)], heel: 34 } },
    { t: 24 * k, pelvis: [xA * 0.6, tall - 0.02, a - 0.05 * s], bend: 12, [B]: { at: [xB * 1.6, up + 0.03 * s, a - 0.28 * s], heel: 52, lift: 0.01 } },
    { t: 27 * k, pelvis: [xA * 0.85, tall - 0.01, a + 0.08 * s], bend: 12, side: 4 * sign(A), [A]: { at: [xA, flat, over], heel: 0 }, [B]: { at: [xB * 1.7, up + 0.07 * s, a - 0.15 * s], heel: 44, lift: 0.05 } },
    { t: 32 * k, pelvis: [xA * 0.8, tall, a + 0.2 * s], bend: 7, side: 3 * sign(A), [B]: { at: [xB * 1.35, up + 0.05 * s, a + 0.13 * s], heel: 12, lift: 0.02 } },
    { t: 39 * k, ...upright({ s: h.home.scale, ahead: over + 0.03 }), [A]: { at: [xA, flat, over] }, [B]: { at: [xB, flat, over], heel: 0, lift: 0 } }, { t: 41 * k },
  ], { arms: 0.6 });
  note(h, t0, 'melangkahi palang', `setinggi ${Math.round(o.high * 100)} cm, kaki ${A === 'L' ? 'kiri' : 'kanan'} dulu`);
  return { from: t0, to: t0 + 41 * k };
}

/** Melompat turun dari tepi setinggi `drop` meter: menekuk dulu, melangkah lepas, jatuh menurut gravitasi, lalu kedua lututnya meredam. */
export function hopDown(h: Human, t0: number, o: { drop: number; far?: number; first?: Side }) {
  const now = standing(h, t0), hip = now.pelvis[1], A = o.first ?? 'R', B = other(A), far = o.far ?? 0.6, off = 11, fall = Math.sqrt((2 * (o.drop - 0.05)) / 9.81) * 24, land = off + fall, low = -o.drop, foot = (s: Side, y: number, z: number, heel = 0): Sole => ({ at: [0.1 * sign(s), y, z], heel, lift: 0.02 });
  const beats: Beat[] = [
    { t: 6, pelvis: [0, hip - 0.14, 0.05], bend: 20, [A]: now[A], [B]: now[B] },
    { t: off, pelvis: [0, hip - 0.07, far * 0.34], bend: 14, [A]: foot(A, DIM.ankleH - 0.05, far * 0.62, 16), [B]: { at: [now[B].at[0], 0.13, now[B].at[2] + 0.03], heel: 46 } },
  ];
  // Selagi jatuh: pinggulnya turun makin cepat, kakinya menjulur mencari tanah.
  for (const u of [0.33, 0.66, 1]) { const y = hip - 0.07 - (o.drop - 0.05) * u * u; beats.push({ t: off + fall * u, pelvis: [0, y, far * (0.34 + 0.6 * u)], bend: 12, [A]: foot(A, Math.max(low + DIM.ankleH, y - hip + 0.12 + 0.05 * (1 - u)), far * (0.62 + 0.4 * u), 14 * (1 - u)), [B]: foot(B, Math.max(low + DIM.ankleH + 0.02 * (1 - u), y - hip + 0.14 + 0.1 * (1 - u)), far * (0.2 + 0.72 * u), 30 * (1 - u)) }); }
  beats.push({ t: land + 3, pelvis: [0, low + hip - 0.23, far * 1.0], bend: 24 }, { t: land + 15, pelvis: [0, low + hip, far * 1.02], bend: 0, [A]: foot(A, low + DIM.ankleH, far * 1.02 - 0.02), [B]: foot(B, low + DIM.ankleH, far * 0.96 - 0.02) }, { t: land + 17 });
  bodily(h, t0, beats, { arms: 0.7, drop: { at: land - 1, by: o.drop } });
  note(h, t0, 'melompat turun', `dari ${Math.round(o.drop * 100)} cm`);
  return { from: t0, to: t0 + land + 17, /** Kedua sepatunya mendarat. */ land: t0 + land };
}
