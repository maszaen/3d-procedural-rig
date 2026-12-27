/**
 * Jembatan · 0. Dari atas, menyorot ke bawah, kameranya turun sekali jalan ke papan di atas arus. Sersan berdiri di ujung dalam papan itu
 * dari awal: beratnya yang menahannya. Jack disuruh ke ujung luar dan tidak mau. Ia didorong sekali. Sisanya ia jalani sendiri: mundur,
 * pelan, tumit demi tumit, sambil melihat ke bawah.
 */
import { doing } from 'rigmo/sim/acting/doing';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { bonds, captain, cue, jack, JACK_Z, lever, PACE, PLANK, recruit, sergeant, SERGEANT_Z, show, stage, v } from './panggung';

/** Jack di luar pagar, menghadap ke dalam. Rekrut di atas papan juga, tapi di sisi dalam pagarnya: beratnya ikut menahan papan itu. */
const START = 0.2, INSIDE = -0.57, SAFE = 0.62, RAIL_Y = 1.08;
export const pushed = show.scene('dorong', (f) => {
  const HANG = [0.091, -0.989, 0.036] as [number, number, number];
  jack.pose(f(-0.5), { ...flat, x: 0, z: START, y: PLANK.top, yaw: 180, hip: 0.968, stance: 0.076, bend: -2 }, 1, 'cut').look(f(-0.5), 'kesal.1', 1, {}, 'cut').gaze(f(-0.5), head(sergeant), 0.5, 0.1).hand(f(-0.5), 'A', 'kepal', 1, {}, 'cut');
  for (const [c, x] of [[bonds.grab, 0], [bonds.strain, 0.2], [bonds.loose, 0.06], [bonds.tail, 0.085]] as const) c.to(f(-0.5), x, 1, 'cut');
  // Sersan di ujung dalam papannya dari gambar pertama sampai terakhir. Beratnya yang menahan Jack di ujung satunya.
  sergeant.pose(f(-0.5), { ...flat, x: 0, z: SERGEANT_Z, y: PLANK.top, yaw: 0, hip: 0.968, stance: 0.09 }, 1, 'cut').look(f(-0.5), 'kesal.2', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.6, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  recruit.pose(f(-0.5), { ...flat, x: 0, z: INSIDE, y: PLANK.top, yaw: 0, hip: 0.963, stance: 0.08 }, 1, 'cut').look(f(-0.5), 'takut.3', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.6, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  captain.pose(f(-0.5), { ...flat, x: 2.54 + PACE * 314, z: -2.25, yaw: -92, hip: 0.968 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.5, 0.1);
  lever.flex.to(f(-0.5), 0.022, 1, 'cut');
  breathe(jack, f(-20), f(330), { rate: 20, deep: 0.7 }); breathe(recruit, f(-20), f(420), { rate: 18, deep: 0.5 }); breathe(sergeant, f(-20), f(420), { rate: 16, deep: 0.4 });

  /* ── Kameranya masih jauh di atas. Di bawah sana seseorang sudah membentak ── */
  const s = doing(stage, sergeant, f(150)), arm = (t: number, R: [number, number, number], bend = 0, frames = 8) => sergeant.pose(t, { R, bend }, frames, 'soft');
  sergeant.look(f(182), 'marah.1', 7);
  s.until(f(186)).do((t) => { arm(t, [0.36, 0.06, 0.93], 6, 9); sergeant.hand(t + 1, 'R', 'tunjuk', 7); }).wait(7).say('s_jalan', { nod: 0.6, gain: 0.36 }).do((t) => { arm(t - 2, HANG); sergeant.hand(t - 2, 'R', 'santai', 8); });
  jack.gaze(f(214), [1.3, 0.2, 0.9], 0.6, 9).gaze(f(236), head(sergeant), 0.55, 7);
  // Ia tidak bergerak. Rekrut di antara mereka melirik sersannya, lalu Jack.
  recruit.pose(f(220), { twist: -34 }, 12, 'soft').pose(f(244), { twist: 0 }, 12, 'soft').gaze(f(222), (t) => sergeant.headAt(t).add(v(-0.34, 0, 0)), 0.8, 9).look(f(226), 'bingung.3', 8).gaze(f(246), head(jack), 0.7, 9).look(f(250), 'takut.3', 8);

  /* ── "Heh! Dengar nggak?!" Gelengan kecil: tidak ── */
  s.until(f(268)).look('marah.2', 5).say('s_cepat', { nod: 0.9 });
  const heard = s.when.s_cepat;
  arm(heard, HANG, 9, 7); sergeant.pose(heard + 30, { bend: 6, L: [0.42, -0.1, 0.86] }, 6, 'soft').hand(heard + 30, 'L', 'buka', 6, { roll: 80 }).pose(heard + 48, { bend: 0, L: HANG }, 9, 'soft').hand(heard + 48, 'L', 'santai', 8);
  jack.look(heard + 24, 'kesal.3', 6).pose(heard + 27, { hy: 9 }, 7, 'soft').pose(heard + 36, { hy: -8 }, 8, 'soft').pose(heard + 46, { hy: 0 }, 7, 'soft').pose(heard + 40, { bend: -3, hp: -4 }, 12, 'soft');
  recruit.look(heard + 3, 'takut.2', 4).kick(heard + 2, 'bend', -2.5, 4, 6).look(heard + 20, 'takut.3', 9);

  /* ── "Isshh... keras kepala banget!" "Dorong dia!" ── */
  s.wait(8).look('kesal.3', 6).say('s_keras', { nod: 0.6 });
  const grumble = s.when.s_keras;
  sergeant.gaze(grumble, [-3, 1.2, 1.4], 0.7, 7).pose(grumble + 1, { hr: -7, hp: 5, bend: 4 }, 9, 'soft').gaze(grumble + 32, head(jack), 0.7, 7).pose(grumble + 34, { hr: 0, hp: 0, bend: 5 }, 9, 'soft');
  s.wait(6).look('marah.3', 5).say('s_suruh', { nod: 0.9 });
  const order = s.when.s_suruh;
  arm(order - 3, [0.3, 0.02, 0.95], 8, 7); sergeant.gaze(order - 6, head(recruit), 0.8, 6).hand(order - 3, 'R', 'tunjuk', 6);
  recruit.gaze(order + 6, (t) => sergeant.headAt(t).add(v(-0.34, 0, 0)), 0.9, 7).look(order + 9, 'sadar.3', 5).pose(order + 8, { twist: -50 }, 11, 'soft').gaze(order + 34, head(jack), 0.8, 9).look(order + 34, 'takut.1', 8).pose(order + 32, { twist: 0 }, 12, 'soft');
  // Rekrut itu ragu. Jack menatapnya, dan rekrut itu tidak sanggup menatap balik.
  jack.gaze(order + 14, head(recruit), 0.6, 9).look(order + 20, 'tenang', 9);
  recruit.gaze(order + 54, [0.1, 1.2, 0.2], 0.6, 9).look(order + 56, 'malu.1', 8);
  s.until(order + 66).look('teriak.1', 4).say('s_lagi', { nod: 1 });
  const again = s.when.s_lagi;
  sergeant.kick(again + 10, 'bend', 6, 5, 9); recruit.look(again + 3, 'takut.2', 4).kick(again + 2, 'bend', -4, 4, 6).gaze(again + 8, head(jack), 0.6, 6);
  arm(again + 26, HANG, 0, 11); sergeant.hand(again + 26, 'R', 'santai', 9).look(again + 28, 'marah.1', 8).gaze(again + 24, head(jack), 0.7, 8);

  /* ── Sekali. Itu saja ── */
  const r = doing(stage, recruit, again + 25).shove(jack, { on: 'front', step: 0.05, hard: 0.95, keep: 3 }), hit = r.when.hit;
  recruit.look(hit - 6, 'sakit.4', 4).look(hit + 14, 'sedih.1', 10).gaze(hit + 10, head(jack), 0.6, 8);
  const j = doing(stage, jack, hit).stumble({ way: 180, far: SAFE - START, resist: 0.7, first: 'R' });
  cue(hit, 'kain', 0.9); cue(hit + 8, 'injak', 0.8); cue(hit + 14, 'injak', 0.6); cue(hit + 9, 'derit papan', 0.8);
  lever.flex.to(hit + 6, 0.03, 8, 'soft'); lever.flex.kick(hit + 9, 0.014, 4.2, 10);
  bonds.strain.to(hit, 1, 4, 'soft'); bonds.strain.to(hit + 26, 0.25, 14, 'soft');
  jack.look(hit - 1, 'sakit.2', 3).look(hit + 16, 'takut.3', 8).kick(hit + 2, 'hp', -7, 5, 5);

  /* ── Ia melihat ke bawah. Lalu ia melangkah mundur sendiri ── */
  const DOWN = [-1.6, -5.2, 0.2] as [number, number, number], still = j.t + 6;
  jack.gaze(hit + 22, DOWN, 0.6, 11).look(hit + 30, 'takut.1', 8).pose(hit + 24, { twist: 8, hp: -14, bend: 4 }, 14, 'soft').look(still + 26, 'telan.1', 5).look(still + 34, 'takut.3', 9).gaze(still + 34, head(recruit), 0.55, 11).pose(still + 34, { twist: 0, hp: 0, bend: -2 }, 14, 'soft').gaze(still + 62, head(sergeant), 0.6, 9).look(still + 64, 'kesal.1', 10, { mouthOpen: 0 }).pose(still + 66, { hp: -3, bend: -3 }, 12, 'soft');
  cue(still + 25, 'napas', 0.8);
  // Tumitnya yang mencari papannya dulu, lalu beratnya. Tiap kali berhenti ia melihat ke bawah.
  const go = still + 84, gap = [0.2, 0.2, 0.18, 0.2, 0.19, 0.18, 0.2, 0.15, 0.15], total = gap.reduce((a, q) => a + q, 0), way = JACK_Z - SAFE, backs: number[] = [];
  j.until(go);
  gap.forEach((q, i) => {
    const t = j.t; backs.push(t);
    j.step({ way: 180, far: (q / total) * way, quick: 0.84, first: i % 2 ? 'R' : 'L', arms: 0 });
    cue(t + 15, 'injak', 0.5); cue(t + 19, 'derit papan', 0.35 + 0.05 * i);
    lever.flex.to(t + 16, 0.03 + 0.0042 * (i + 1), 14, 'soft'); lever.flex.kick(t + 20, 0.006, 3.6, 9);
    // Dua kali ia berhenti lebih lama: di tengah papannya, dan waktu tumitnya hampir habis.
    j.wait([2, 4, 26, 3, 5, 34, 4, 22, 0][i]);
  });
  const edge = j.t, look = (t: number, x: number, k = 0.6) => jack.gaze(t, [x, -5.0, 1.2 + (t - go) * 0.004], k, 11).pose(t, { hp: -17, bend: 6, twist: x < 0 ? 9 : -9, hr: x < 0 ? 4 : -4 }, 14, 'soft');
  look(go + 4, -1.5); look(backs[1] + 6, -1.0); look(backs[2] + 26, -1.7, 0.7); look(backs[4] + 4, -1.2); look(backs[5] + 28, -1.8, 0.7); look(backs[7] + 10, -1.1, 0.7);
  jack.look(go + 6, 'takut.3', 9).look(backs[2] + 30, 'takut.1', 8).look(backs[3] + 4, 'takut.3', 10).look(backs[5] + 30, 'telan.1', 5).look(backs[5] + 40, 'takut.1', 8).look(backs[7] + 14, 'takut.1', 8);
  for (const [t, k] of [[backs[2] + 30, 0.6], [backs[5] + 40, 0.8]] as const) cue(t, 'napas', k);
  // Tumitnya menemukan ujungnya: di belakangnya tidak ada apa-apa lagi. Ia diam.
  jack.look(edge - 12, 'sadar.3', 5).pose(edge - 10, { bend: 12, hp: -8, twist: 0, hr: 0 }, 6, 'soft').kick(edge - 8, 'bend', 6, 2.4, 9).pose(edge + 10, { bend: 2, hp: -6 }, 20, 'soft').look(edge + 6, 'takut.1', 9).gaze(edge + 30, head(sergeant), 0.55, 12).look(edge + 34, 'kesal.1', 12, { mouthOpen: 0 }).pose(edge + 32, { hp: -2, bend: 0 }, 16, 'soft');
  bonds.strain.to(edge - 9, 0.8, 5, 'soft'); bonds.strain.to(edge + 14, 0.25, 16, 'soft'); cue(edge - 8, 'kaget', 0.7); cue(edge - 7, 'derit papan', 0.9); lever.flex.kick(edge - 7, 0.012, 3.2, 12);

  /* ── Rekrut itu turun dari papannya dan kembali ke tempatnya di pagar ── */
  recruit.gaze(still + 20, null, 0, 10);
  r.until(go + 18).face(90, { swivel: 120, swing: 0 }).hopDown({ drop: PLANK.top, far: 0.5 }).go([[1.6, -1.3], [3.3, -0.85]], { speed: 0.9, turn: -26, swing: 0.4, steps: 'langkah', loud: 0.4 });
  cue(r.when.land ?? go + 60, 'injak', 0.6);
  recruit.gaze(r.t - 4, head(jack), 0.7, 11).look(r.t, 'sedih.1', 12);

  /* ── "Berdiri di situ. Diam!" ── */
  sergeant.gaze(go + 10, () => jack.part('LF', go).setY(PLANK.top), 0.4, 14).look(go + 14, 'bosan.2', 12).gaze(backs[6], head(jack), 0.6, 12);
  s.until(edge + 24).look('marah.1', 6).say('s_diam', { nod: 0.8 });
  const told = s.when.s_diam;
  arm(told, [0.3, -0.5, 0.8], 5, 7); sergeant.hand(told, 'R', 'tunjuk', 6); arm(told + 24, [0.34, -0.32, 0.88], 7, 6); arm(told + 42, HANG, 0, 12); sergeant.hand(told + 42, 'R', 'santai', 9).look(told + 50, 'bosan.1', 12);

  /* ── Jarinya mulai mencari simpulnya: di situ gambar berikutnya mulai ── */
  const LEN = Math.ceil(s.t - f(0)) + 40, end = f(LEN);
  breathe(jack, go, end - 0.1, { rate: 24, deep: 0.85 });
  bonds.strain.to(end - 26, 0.15, 12, 'soft'); bonds.grab.to(end - 20, 1, 8, 'soft');
  jack.hand(end - 26, 'R', 'cubit', 12, { flex: 34 }).hand(end - 24, 'L', 'santai', 12, { flex: -4 }).pose(end - 40, { ...flat, z: JACK_Z, y: PLANK.top, yaw: 180, hip: 0.962, stance: 0.072, bend: 2 }, 24, 'soft').gaze(end - 24, head(sergeant), 0.5, 8);
  void RAIL_Y;

  /* ── Kamera ── */
  // Satu gerakan saja dari atas lembah ke papannya: jaraknya menyusut rata, dan melambat sekali, di ujungnya.
  const n = (t: number) => Math.round(t - f(0)), LAND = f(250), GOAL = v(0, 1.5, 0.35), TOP = v(-26, 168, 30), NEAR = v(-5.0, 3.3, 7.6).sub(GOAL), far = TOP.length(), near = NEAR.length();
  const drop = (t: number) => { const x = Math.min(1, Math.max(0, (t - f(0)) / (LAND - f(0)))); return 1 - (1 - x) ** 2.4; };
  const eyes = (t: number) => { const u = drop(t); return TOP.clone().normalize().lerp(NEAR.clone().normalize(), u * u).normalize().multiplyScalar(far ** (1 - u) * near ** u).add(GOAL); };
  const REFUSE = n(heard) - 4, PUSH = n(order) - 8, LOW = n(hit) + 26, STEPS = n(go) - 6, BELOW = n(backs[3]) - 6, NEARLY = n(backs[6]) - 4, ENDS = n(edge) + 18;
  return {
    len: LEN,
    setups: [
      { f: 0, name: 'from above', fstop: 11, cam: [{ f: 0, eye: eyes, at: () => GOAL, mm: 34, via: 'line' }, { f: REFUSE, mm: 34 }] },
      { f: REFUSE, name: 'he will not walk', fstop: 8, cam: [{ f: REFUSE, eye: [-1.36, 2.13, -1.36], at: [0, 1.95, -0.2], mm: 42, via: 'line' }, { f: PUSH, eye: [-1.24, 2.11, -1.24], mm: 43 }] },
      { f: PUSH, name: 'push him', fstop: 8, cam: [{ f: PUSH, eye: [-1.52, 2.05, 1.95], at: [0, 1.54, -0.56], mm: 33, via: 'line' }, { f: LOW, eye: [-1.5, 2.05, 2.06], at: [0.02, 1.6, -0.44], mm: 33 }] },
      { f: LOW, name: 'what is below', fstop: 7, cam: [{ f: LOW, eye: [-0.46, 2.98, -0.34], at: [0.1, 0.76, 1.36], mm: 28, via: 'line' }, { f: STEPS, eye: [-0.43, 3.03, -0.3], at: [0.1, 0.7, 1.46], mm: 29 }] },
      { f: STEPS, name: 'by himself', fstop: 8, cam: [{ f: STEPS, eye: [-2.44, 1.95, 3.7], at: [0, 1.4, 0.36], mm: 31, via: 'line' }, { f: BELOW, eye: [-2.36, 1.92, 3.95], at: [0, 1.4, 0.6], mm: 31 }] },
      { f: BELOW, name: 'heel by heel', fstop: 6.3, cam: [{ f: BELOW, eye: [-0.92, 1.02, 3.35], at: [0.03, 0.66, 1.42], mm: 38, via: 'line' }, { f: NEARLY, eye: [-0.86, 1.0, 3.5], at: [0.03, 0.66, 1.72], mm: 39 }] },
      { f: NEARLY, name: 'the end of the plank', fstop: 5, cam: [{ f: NEARLY, eye: [-1.02, 2.12, 0.52], at: (t) => jack.headAt(t, -0.12).add(v(0.14, 0, 0)), mm: 42, via: 'line' }, { f: ENDS, eye: [-0.98, 2.1, 0.62], mm: 44 }] },
      { f: ENDS, name: 'two ends of a plank', fstop: 10, cam: [{ f: ENDS, eye: [-2.62, 2.24, 4.05], at: [0.04, 1.6, 0.86], mm: 38, via: 'line' }, { f: LEN, eye: [-2.36, 2.12, 3.78], at: [0.04, 1.64, 0.7], mm: 39 }] },
    ],
  };
});
