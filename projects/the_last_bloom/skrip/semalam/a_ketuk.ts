/** Semalam · 1. Koin di depan pintu yang tertutup, tiga ketukan, dan seorang kapten yang tidak suka diganggu. */
import { doing } from 'rigmo/sim/acting/doing';
import { single } from 'rigmo/sim/acting/framing';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { sit } from 'rigmo/sim/acting/postures';
import { travel } from 'rigmo/sim/acting/travel';
import { BOOK, bottleAt, gate, hangBottle, HERO, hung, inShot, pegX, pen, writing } from './gudang';
import { pinchCoin } from './koin';
import { bunga, captain, cue, DESK, F, guard, jack, lamps, leave, ramp, recruit, say, secs, sergeant, show, stage, v, wife } from './panggung';

/** Selangkah dari pintu gudang, di halaman. Dari sini ia masuk sampai ke depan meja. */
const OUT = { x: 4.4, z: 1.5 }, SHOW = v(OUT.x - 0.36, 1.47, OUT.z - 0.2);
export const DESKSIDE = { x: 0.05, z: 0.25, yaw: -100 }, SEAT = { x: -0.98, z: -0.05 };
/** Tinggi pijakan dari halaman ke lantai gudang. */
export const doorstep = (x: number) => F * ramp(3.25, 2.75, x);
/** Penanya mulai menulis lagi di frame ini, dan tidak berhenti sampai Jack sudah di depannya. */
export const resumed = { at: 0 };

const jam = (n: number) => show.find('ketuk').f(n);
show.scene('ketuk', (f) => {
  leave(f(-0.5), wife, bunga, recruit, guard);
  gate.to(f(-1), 0, 0.01, 'cut');

  /* ───────── Jack di luar ───────── */
  jack.pose(f(-0.5), { ...flat, ...OUT, y: 0, yaw: -90 }, 1, 'cut').look(f(-0.5), 'takut.3', 1, { sweat: 0 }, 'cut').gaze(f(-0.5), () => SHOW, 0.6, 0.1);
  jack.hand(f(-0.5), 'R', 'tunjukkan', 1, { roll: 84, flex: -54, dev: -20 }, 'cut').hand(f(-0.5), 'L', 'santai', 1, {}, 'cut').pose(f(-0.5), { re: -25 }, 1, 'cut');
  const hip = (t: number) => stage.inSet(jack.part('pelvis', t, [-0.17, 0, 0.05])), held = (t: number) => SHOW.clone().add(v(0, 0.0125 * Math.sin((t - f(0)) * 0.11) + 0.002 * Math.sin((t - f(0)) * 0.37), 0.007 * Math.sin((t - f(0)) * 0.083)));
  // Koinnya digenggam, masuk saku. Matanya pindah ke pintu.
  jack.gaze(f(38), () => gate.knuckles(), 0.7, 9).pin('R', f(-0.5), f(92), (t) => { const u = ramp(f(50), f(78), t); return held(t).lerp(hip(t), u).add(v(-0.16 * Math.sin(Math.PI * u), 0, 0)); }, { in: 0, out: 12, by: 'pinch' }).hand(f(52), 'R', 'cubit', 12, { roll: -64, flex: -40, dev: -13 }).pose(f(60), { re: 0 }, 14, 'soft'); cue(f(80), 'saku', 0.5);
  pinchCoin(jack, f(-0.5), f(74), (t) => 5 * Math.sin((t - f(0)) * 0.09));
  const j = doing(stage, jack, f(62), { steps: 'bot tanah', loud: 0.7 });
  j.go([gate.stand('pull').at], { speed: 1.0, eyes: () => gate.knuckles() }).wait(4).knock(gate.knuckles(), { hand: 'R', heard: (t) => cue(t, 'ketuk pintu', 1) });
  const first = j.t - 32, inside = f(68), stop = first + 10, mutter = stop + 16, shout = mutter + secs('k_apasih') * 24 + 9, done = shout + secs('k_buka') * 24;
  j.until(done + 5).look('takut.1', 8, { sweat: 0 }).pull(gate, { to: [[1.5, 0.92], [DESKSIDE.x, DESKSIDE.z]], walk: { floor: (x) => doorstep(x), turn: DESKSIDE.yaw, low: 0.05 } });
  const open = j.when.open, there = j.t;

  /* ───────── Kapten di dalam ───────── */
  const write = writing(f(-10), stop), rest = write(stop).add(v(-0.03, 0.06, 0.01));
  resumed.at = done + 26;
  const again = writing(resumed.at, 1e9), tip = (t: number) => (t < stop ? write(t) : t < resumed.at - 12 ? write(stop).lerp(rest, ramp(stop, stop + 6, t)) : rest.clone().lerp(again(t), ramp(resumed.at - 12, resumed.at, t)));
  captain.pose(f(-0.5), { ...flat, ...SEAT, y: F, yaw: 90, ...sit(captain, { seat: 0.475, back: 0.36, wide: 0.13 }), bend: 15, hp: -12, L: [0.3, -0.33, 0.62] }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), tip, 0.8, 0.1);
  captain.hand(f(-0.5), 'R', 'cubit', 1, { roll: 36, flex: 14 }, 'cut').hand(f(-0.5), 'L', 'rata', 1, { roll: 60, flex: 10 }, 'cut');
  const LEN = Math.ceil(there - f(0) + 6);
  captain.pin('R', f(-0.5), f(LEN) - 0.4, (t) => tip(t).add(v(-0.03, 0.05, 0.012)), { in: 0, out: 0, by: 'pinch' }).pin('L', f(-0.5), f(LEN) - 0.4, [BOOK[0] - 0.03, DESK + 0.035, BOOK[2] - 0.12], { in: 0, out: 0, by: 'palm' });
  pen(f(-1), f(LEN) - 0.4, tip);
  for (const [a, b] of [[inside - 4, stop - 6], [resumed.at + 6, resumed.at + 160]]) for (let t = a; t < b; t += 31) cue(t, 'pena', 0.8);
  // Tulisannya terpotong. Matanya saja yang naik, lalu ia menggerutu ke bukunya sendiri.
  const knocker = () => v(2.5, 1.5, 1.0);
  captain.look(stop, 'kesal.2', 5).look(stop + 8, 'kesal.1', 6, { mouthOpen: 0 }).gaze(stop + 4, knocker, 0.35, 7).pose(stop + 2, { hp: -4, bend: 12 }, 9, 'soft');
  say(mutter, 'k_apasih', { nod: 0.25 });
  // Matanya diputar ke langit-langit, kepalanya menggeleng pelan.
  captain.gaze(mutter + 10, () => v(0.5, 2.6, 0.9), 0.55, 9).pose(mutter + 8, { hp: 3, hr: 7 }, 11, 'soft').look(mutter + 24, 'bosan.4', 8).pose(mutter + 30, { hy: -7, hr: -3 }, 9, 'soft').pose(mutter + 41, { hy: 6 }, 10, 'soft').pose(mutter + 54, { hy: 0, hr: 0, hp: -2 }, 11, 'soft').gaze(mutter + 52, () => v(0.4, 0.9, 0.4), 0.5, 10).look(mutter + 56, 'kesal.1', 8);
  // Baru sesudah itu suaranya naik.
  captain.gaze(shout - 5, knocker, 0.95, 5).look(shout - 2, 'marah.3', 3).look(shout + 22, 'marah.1', 7).pose(shout - 5, { bend: 8, hp: 4 }, 5, 'soft').pose(shout + 1, { bend: 22, hp: 10, twist: -9 }, 4, 'pop'); say(shout, 'k_buka', { nod: 0.5 });
  captain.look(done - 4, 'kesal.1', 8).pose(done, { bend: 15, hp: -12, twist: 0 }, 18, 'soft').gaze(done + 4, tip, 0.8, 11).look(done + 24, 'bosan.1', 14);
  breathe(captain, f(-12), f(LEN) - 0.4, { rate: 15, deep: 0.35 });

  /* ───────── Jack masuk, menutup pintu di belakangnya tanpa menoleh ───────── */
  cue(open - 2, 'gerendel', 0.7); cue(open + 2, 'pintu pelan', 0.7); cue(j.when.shut - 1, 'pintu gudang', 0.6);
  jack.look(open + 26, 'takut.3', 10, { sweat: 0 }).gaze(open + 22, head(captain), 0.7, 12).gaze(open + 58, () => bottleAt(HERO - 4), 0.6, 12).gaze(there - 26, head(captain), 0.7, 12);
  breathe(jack, f(-12), there, { rate: 24, deep: 0.5 });

  /* ───────── Sersan: menggantung botol satu per satu ───────── */
  for (let i = 0; i < HERO - 3; i++) hung(i, f(-1), 1e6);
  hung(HERO + 1, f(-1), 1e6);
  sergeant.pose(f(-0.5), { ...flat, x: pegX(HERO - 3) - 0.02, z: 1.7, y: F, yaw: 6, L: [0.12, -0.5, 0.5] }, 1, 'cut').look(f(-0.5), 'bosan.2', 1, {}, 'cut').gaze(f(-0.5), () => bottleAt(HERO - 3), 0.5, 0.1).hand(f(-0.5), 'L', 'kepal', 1, { flex: 6 }, 'cut').hand(f(-0.5), 'R', 'cubit', 1, {}, 'cut');
  hangBottle(HERO - 3, inside + 12, 4);
  // Ketukan itu: ia menengok ke pintu, lalu ke kaptennya, dan cepat-cepat kembali ke pakunya.
  sergeant.gaze(stop + 6, knocker, 0.9, 8).look(stop + 8, 'sadar.3', 8).gaze(mutter + 20, head(captain), 0.7, 12).look(mutter + 24, 'tenang', 10).look(shout + 3, 'takut.3', 4, { sweat: 0 }).kick(shout + 2, 'bend', 5, 3, 7).gaze(shout + 18, () => bottleAt(HERO - 3), 0.7, 9).look(shout + 30, 'bosan.2', 14).gaze(open + 16, head(jack), 0.7, 12);
  const next = travel(sergeant, done + 8, [[pegX(HERO - 2) - 0.02, 1.7]], { speed: 0.55, turn: 6, swing: [0, 0.3], sway: 1.5 });
  stage.footsteps(sergeant, 'langkah kayu', next.from, next.to, 0.25); sergeant.gaze(open + 60, () => bottleAt(HERO - 2), 0.6, 12);
  breathe(sergeant, f(-12), there, { rate: 17, deep: 0.4 });
  cue(f(2), 'suasana sore', 0.6);

  const COIN = SHOW.clone();
  return {
    len: LEN,
    setups: [
      // Koin di depan mukanya, persis koin yang dipegang kapten di ujung scene 1. Lalu mukanya.
      { f: 0, name: 'coin', fstop: 2.2, shake: 0.006, cam: [{ f: 0, eye: [COIN.x - 1.0, COIN.y + 0.01, COIN.z - 0.02], at: [COIN.x, COIN.y + 0.007, COIN.z], mm: 58, focus: () => COIN, via: 'line' }, { f: 36, eye: [COIN.x - 0.98, COIN.y + 0.01, COIN.z - 0.02], via: 'soft', focus: () => COIN }, { f: 48, eye: [COIN.x - 0.975, COIN.y + 0.01, COIN.z - 0.02], focus: head(jack), via: 'line' }, { f: inside - f(0), eye: [COIN.x - 0.965, COIN.y + 0.01, COIN.z - 0.02] }] },
      { f: inside - f(0), name: 'corner', fstop: 5.6, shake: 0, cam: [{ f: inside - f(0), eye: [2.42, F + 1.8, -2.02], at: [-0.5, 1.12, 0.62], mm: 29, via: 'line' }, { f: mutter - f(0) - 2, eye: [2.34, F + 1.79, -1.95] }] },
      { f: mutter - f(0) - 2, name: 'disturbed', fstop: 2.8, shake: 0.003, cam: [{ ...single(captain, jam, mutter - f(0) + 10, { f: mutter - f(0) - 2, size: 'chest', set: true, from: 26, up: 0.02, mm: 44, x: -0.12, y: 0.1, tight: 0.92 }), via: 'line' }, single(captain, jam, mutter - f(0) + 10, { f: done - f(0) + 2, size: 'chest', set: true, from: 26, up: 0.02, mm: 44, x: -0.12, y: 0.1, tight: 1.02 })] },
      { f: done - f(0) + 2, name: 'comes in', fstop: 5.6, shake: 0, cam: [{ f: done - f(0) + 2, eye: [-2.12, 1.74, -1.46], at: [1.2, 1.2, 0.72], mm: 26, via: 'line' }, { f: there - f(0) + 6, eye: [-2.04, 1.72, -1.38], at: [0.75, 1.16, 0.5] }] },
    ],
  };
});

/* ───────── Cahaya: matahari lewat jeruji di belakang kapten, dan halaman yang terang di balik pintu ───────── */
export function daylight(shot: string) {
  const { from, to } = inShot(shot);
  lamps.beam(from, to, { at: [-6.9, 2.2, -0.5], aim: [0.02, 1.6, 0.2], color: 0xffb870, power: 21, angle: 12, soft: 0.25, reach: 22, near: 3 });
  lamps.glow(from, to, { at: [1.9, 1.75, 0.95], color: 0xffc99a, power: 1.0, reach: 5.5 });
  lamps.glow(from, to, { at: [-0.9, 1.75, -1.5], color: 0xffc296, power: 0.55, reach: 4.2 });
  lamps.glow(from, to, { at: [-5.3, 2.5, -0.1], color: 0xffb070, power: 5, reach: 5.6 });
  lamps.fill(from, to, { color: 0xffe0c4, power: 0.32 });
}
daylight('ketuk');
