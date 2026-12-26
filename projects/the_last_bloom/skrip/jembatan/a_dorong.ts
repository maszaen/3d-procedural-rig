/**
 * Jembatan · 0. Dari atas, menyorot ke bawah, kameranya turun sekali jalan ke papan di atas arus. Jack disuruh ke ujung papan dan tidak mau.
 * Ia berdiri menatap sersannya dan hanya mundur kalau didorong, sampai tumitnya di ujung papan.
 */
import { doing } from 'rigmo/sim/acting/doing';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { bonds, captain, cue, jack, JACK_Z, lever, PACE, PLANK, recruit, sergeant, SERGEANT_Z, show, stage, v } from './panggung';

/** Tempat Jack dan sersannya berdiri waktu kameranya sampai, dan pagar yang harus dilangkahi untuk kembali. */
const START = 1.22, BEHIND = 0.52, RAIL = -0.15, HIGH = 1.08 - PLANK.top;
export const pushed = show.scene('dorong', (f) => {
  jack.pose(f(-0.5), { ...flat, x: 0, z: START, y: PLANK.top, yaw: 180, hip: 0.968, stance: 0.076, bend: -2 }, 1, 'cut').look(f(-0.5), 'kesal.1', 1, {}, 'cut').gaze(f(-0.5), head(sergeant), 0.5, 0.1).hand(f(-0.5), 'A', 'kepal', 1, {}, 'cut');
  for (const [c, x] of [[bonds.grab, 0], [bonds.strain, 0.2], [bonds.loose, 0.06], [bonds.tail, 0.085]] as const) c.to(f(-0.5), x, 1, 'cut');
  sergeant.pose(f(-0.5), { ...flat, x: 0, z: BEHIND, y: PLANK.top, yaw: 0, hip: 0.968, stance: 0.09 }, 1, 'cut').look(f(-0.5), 'kesal.2', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.6, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  captain.pose(f(-0.5), { ...flat, x: 2.0 + PACE * 314, z: -2.3, yaw: -90, hip: 0.968 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.5, 0.1);
  recruit.pose(f(-0.5), { ...flat, x: 3.3, z: -0.85, yaw: -30, hip: 0.963 }, 1, 'cut').look(f(-0.5), 'takut.3', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.6, 0.1);
  lever.flex.to(f(-0.5), 0.03, 1, 'cut');

  const s = doing(stage, sergeant, f(150)), shoves: number[] = [];
  /** Satu dorongan: sersannya melangkah masuk, Jack terlempar mundur `far` meter, papannya melentur, lalu ia memasang kakinya lagi. */
  const push = (far: number, step: number, hard = 1) => {
    s.shove(jack, { on: 'front', step, hard });
    const hit = s.when.hit, back = doing(stage, jack, hit).stumble({ way: 180, far, resist: 0.9, first: shoves.length % 2 ? 'L' : 'R' });
    shoves.push(hit);
    cue(hit, 'kain', 0.9 * hard); cue(hit + 8, 'injak', 0.75 * hard); cue(hit + 14, 'injak', 0.55 * hard); cue(hit + 9, 'derit papan', 0.7);
    lever.flex.to(hit + 6, 0.034 + 0.008 * shoves.length, 8, 'soft'); lever.flex.kick(hit + 9, 0.014 * hard, 4.2, 9);
    bonds.strain.to(hit, 1, 4, 'soft'); bonds.strain.to(hit + 24, 0.2, 14, 'soft');
    jack.look(hit - 1, 'sakit.2', 3).look(hit + 16, 'kesal.1', 9).kick(hit + 2, 'hp', -7 * hard, 5, 5);
    recruit.look(hit + 2, 'takut.1', 4).kick(hit + 2, 'bend', -3, 4, 6);
    return back;
  };

  /* ── Kameranya masih jauh di atas. Di bawah sana seseorang sudah membentak ── */
  breathe(jack, f(-20), f(236), { rate: 26, deep: 0.8 });
  sergeant.look(f(182), 'marah.1', 7);
  s.until(f(186)).do((t) => { sergeant.pose(t, { R: [0.36, 0.02, 0.93], bend: 6 }, 9, 'soft').hand(t + 1, 'R', 'tunjuk', 7); }).wait(7).say('s_jalan', { nod: 0.6, gain: 0.36 });
  jack.gaze(f(214), [0.3, 0.6, 2.4], 0.5, 8).gaze(f(232), head(sergeant), 0.5, 6);
  s.do((t) => { sergeant.pose(t - 3, { R: [0.091, -0.989, 0.036], bend: 0 }, 9, 'soft').hand(t - 3, 'R', 'santai', 8); }).wait(9);
  push(0.3, 0.2);
  // Ia tidak melangkah sendiri. Berdiri lagi, dagunya diangkat, matanya tidak lepas dari sersannya.
  const planted = s.when.hit + 32;
  jack.pose(planted, { bend: -3, hp: -4 }, 10, 'soft').gaze(planted - 6, head(sergeant), 0.6, 6);

  /* ── "Heh! Dengar nggak?!" ── */
  s.wait(8).look('marah.2', 5).say('s_cepat', { nod: 0.9 }).wait(5);
  const heard = s.when.s_cepat;
  sergeant.pose(heard, { bend: 11, hp: 4 }, 7, 'soft').pose(heard + 30, { bend: 6, hp: 0, L: [0.42, -0.1, 0.86] }, 6, 'soft').hand(heard + 30, 'L', 'buka', 6, { roll: 80 }).pose(heard + 46, { bend: 0, L: [0.091, -0.989, 0.036] }, 8, 'soft').hand(heard + 46, 'L', 'santai', 8);
  // Gelengan kecil: tidak.
  jack.look(heard + 26, 'kesal.3', 6).pose(heard + 28, { hy: 9 }, 6, 'soft').pose(heard + 35, { hy: -8 }, 7, 'soft').pose(heard + 43, { hy: 0 }, 6, 'soft');
  push(0.32, 0.27, 1.05);

  /* ── "Keras kepala banget!" ── */
  s.wait(1).look('kesal.3', 6).say('s_keras', { nod: 0.7 });
  const grumble = s.when.s_keras;
  sergeant.gaze(grumble, [-3, 1.2, 1.4], 0.7, 7).pose(grumble + 1, { hr: -7, hp: 5, bend: 4 }, 9, 'soft').gaze(grumble + 30, head(jack), 0.7, 6).pose(grumble + 32, { hr: 0, hp: 0, bend: 9, L: [0.44, -0.2, 0.86] }, 8, 'soft').hand(grumble + 32, 'L', 'buka', 7, { roll: 86, flex: -10 }).look(grumble + 34, 'marah.3', 5).pose(grumble + 62, { bend: 0, L: [0.091, -0.989, 0.036] }, 10, 'soft').hand(grumble + 62, 'L', 'santai', 9);
  // Jack melirik ke belakang: papannya tinggal sedikit, di bawahnya arus ke bibir air terjun. Ia menelan ludah, lalu menatap lagi.
  jack.gaze(grumble + 22, [-5, -4.2, -1.6], 0.5, 9).look(grumble + 25, 'takut.3', 7).pose(grumble + 22, { twist: 6, bend: -4 }, 12, 'soft').look(grumble + 50, 'telan.1', 5).look(grumble + 57, 'takut.1', 6).gaze(grumble + 60, head(sergeant), 0.55, 7).pose(grumble + 58, { twist: 0, bend: -2 }, 11, 'soft').look(grumble + 68, 'kesal.1', 7);
  cue(grumble + 49, 'napas', 0.8);

  /* ── "Maju! Maju!" ── */
  s.wait(3).look('teriak.1', 4).mark('go').say('s_maju', { nod: 1, wait: false }).wait(9);
  push(0.21, 0.22, 1.1);

  /* ── "Mau didorong terus, hah?!" ── */
  s.wait(3).look('marah.4', 5).say('s_dorong', { nod: 1, wait: false });
  const last = s.when.s_dorong;
  sergeant.pose(last, { bend: 14, hp: 5 }, 6, 'soft'); jack.look(last + 2, 'marah.1', 5).pose(last + 3, { bend: 3, hp: -2 }, 9, 'soft');
  s.wait(19);
  // Dorongan terakhir: tumitnya lewat ujung papan. Badannya sudah condong ke atas arus, talinya menegang, lalu ia melipat badannya ke depan.
  const edge = push(JACK_Z - START - 0.83, 0.17, 1.2);
  edge.teeter({ way: 180, much: 1 }).mark('safe');
  const { peak, safe } = edge.when;
  jack.look(peak - 6, 'syok.2', 3).look(peak + 3, 'sakit.4', 4).look(peak + 22, 'takut.2', 6).gaze(peak - 4, null).gaze(peak + 8, [0, 0.62, 1.6], 0.5, 6).gaze(safe - 10, [-4.6, -4.4, -1.2], 0.45, 9).look(safe - 6, 'takut.3', 8).gaze(safe + 20, head(sergeant), 0.5, 9).look(safe + 24, 'takut.1', 9);
  bonds.strain.to(peak - 4, 1, 4, 'soft'); bonds.strain.to(safe, 0.25, 14, 'soft');
  jack.hand(peak - 5, 'A', 'cakar', 4, { flex: -14 }).hand(safe - 4, 'A', 'kepal', 10);
  cue(peak - 2, 'kaget', 1); cue(peak, 'tali tegang', 1); cue(peak + 6, 'derit papan', 1); cue(peak + 13, 'injak', 0.6);
  lever.flex.kick(peak, 0.018, 3.2, 12);
  breathe(jack, peak + 20, f(1e5), { rate: 52, deep: 0.9 });
  recruit.look(peak, 'takut.2', 3).kick(peak, 'bend', -5, 4, 8).gaze(peak + 24, [5.2, 0.9, -2.6], 0.6, 7).gaze(safe + 40, head(jack), 0.5, 9).look(safe + 40, 'takut.3', 8);

  /* ── "Berdiri di situ. Diam!" Sersannya mundur dari ujung papan, melangkahi pagar, dan berdiri di ujung dalamnya ── */
  s.until(peak + 4).go([[0, 1.12]], { face: 0, speed: 1.1, lead: 4, eyes: head(jack), steps: 'injak', loud: 0.5 }).look('marah.1', 6).wait(2).say('s_diam', { nod: 0.8 });
  const still = s.when.s_diam;
  sergeant.pose(still, { R: [0.3, -0.6, 0.74], bend: 7 }, 7, 'soft').hand(still, 'R', 'tunjuk', 6).pose(still + 24, { R: [0.34, -0.38, 0.86] }, 6, 'soft').pose(still + 40, { R: [0.091, -0.989, 0.036], bend: 0 }, 11, 'soft').hand(still + 40, 'R', 'santai', 9);
  s.wait(9).go([[0, 0.36]], { speed: 0.95, in: 9, steps: 'injak', loud: 0.55, eyes: () => v(0.4, 1.5, -5) }).do((t) => t - 15).look('kesal.2', 9).mark('rail');
  s.stepOver({ ahead: sergeant.get('z', s.t) - RAIL, high: HIGH, first: 'L' }).mark('inside');
  s.go([[0, SERGEANT_Z]], { speed: 1.0, turn: 0, swivel: 150, steps: 'injak', loud: 0.6 }).look('bosan.1', 12).eyes(head(jack), 0.4, 9);
  lever.flex.to(s.when.rail, 0.022, 40, 'soft');

  /* ── Jarinya mulai mencari simpulnya: di situ gambar berikutnya mulai ── */
  const LEN = Math.ceil(s.t - f(0)) + 16, end = f(LEN);
  bonds.strain.to(end - 26, 0.15, 12, 'soft'); bonds.grab.to(end - 20, 1, 8, 'soft');
  jack.hand(end - 26, 'R', 'cubit', 12, { flex: 34 }).hand(end - 24, 'L', 'santai', 12, { flex: -4 }).pose(end - 40, { ...flat, z: JACK_Z, y: PLANK.top, yaw: 180, hip: 0.962, stance: 0.072, bend: 2 }, 24, 'soft').gaze(end - 24, head(sergeant), 0.5, 8);
  captain.look(f(40), 'tenang', 1);

  /* ── Kamera ── */
  // Satu gerakan saja dari atas lembah ke papannya: jaraknya menyusut rata, dan melambat sekali, di ujungnya.
  const n = (t: number) => t - f(0), LAND = f(250), GOAL = v(0, 1.62, 1.0), TOP = v(-26, 168, 30), NEAR = v(-5.1, 3.5, 8.2).sub(GOAL), far = TOP.length(), near = NEAR.length();
  const drop = (t: number) => { const x = Math.min(1, Math.max(0, (t - f(0)) / (LAND - f(0)))); return 1 - (1 - x) ** 2.4; };
  const eyes = (t: number) => { const u = drop(t); return TOP.clone().normalize().lerp(NEAR.clone().normalize(), u * u).normalize().multiplyScalar(far ** (1 - u) * near ** u).add(GOAL); };
  const [one, two, three, four] = shoves, FACE = n(grumble) + 20, BOOTS = n(s.when.go) - 2, OVER = n(last) - 4, HOLD = n(peak) + 34, BACK = n(still) + 48;
  void one; void three; void four;
  return {
    len: LEN,
    setups: [
      { f: 0, name: 'from above', fstop: 11, cam: [{ f: 0, eye: eyes, at: () => GOAL, mm: 34, via: 'line' }, { f: n(heard) - 4, mm: 34 }] },
      { f: n(heard) - 4, name: 'he will not walk', fstop: 6, cam: [{ f: n(heard) - 4, eye: [-1.95, 2.06, 3.1], at: [0.02, 1.86, 1.12], mm: 42, via: 'line' }, { f: n(two) - 4, eye: [-1.9, 2.04, 3.06], at: [0.02, 1.86, 1.16], mm: 43, via: 'soft' }, { f: n(two) + 26, eye: [-2.05, 2.04, 3.3], at: [0.02, 1.86, 1.4], mm: 43, via: 'line' }, { f: FACE, eye: [-2.02, 2.03, 3.26], mm: 44 }] },
      { f: FACE, name: 'his face', fstop: 4, cam: [{ f: FACE, eye: [-0.98, 2.16, 0.42], at: (t) => jack.headAt(t, -0.04).add(v(0.1, 0, 0)), mm: 50, via: 'line' }, { f: BOOTS, eye: [-0.92, 2.14, 0.5], mm: 52 }] },
      { f: BOOTS, name: 'boots', fstop: 7, cam: [{ f: BOOTS, eye: [-0.86, 1.5, 3.32], at: [0.02, 0.52, 2.0], mm: 36, via: 'line' }, { f: OVER, eye: [-0.8, 1.42, 3.3], at: [0.02, 0.55, 2.14], mm: 37 }] },
      { f: OVER, name: 'the edge', fstop: 9, cam: [{ f: OVER, eye: [-1.75, 4.1, 4.5], at: [0, 1.4, 1.74], mm: 30, via: 'line' }, { f: HOLD, eye: [-1.62, 3.9, 4.36], at: [0, 1.44, 1.92], mm: 33 }] },
      { f: HOLD, name: 'stand there', fstop: 4.5, cam: [{ f: HOLD, eye: [-1.12, 2.06, 0.46], at: (t) => jack.headAt(t, -0.1).add(v(0.16, 0, 0)), mm: 44, via: 'line' }, { f: BACK, eye: [-1.06, 2.05, 0.56], mm: 46 }] },
      { f: BACK, name: 'two ends of a plank', fstop: 10, cam: [{ f: BACK, eye: [-2.62, 2.24, 4.05], at: [0.04, 1.6, 0.86], mm: 38, via: 'line' }, { f: LEN, eye: [-2.36, 2.12, 3.78], at: [0.04, 1.64, 0.7], mm: 39 }] },
    ],
  };
});
