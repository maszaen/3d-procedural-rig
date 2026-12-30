/**
 * Lolos · 9. Hilang. Kameranya tidak ikut jatuh. Yang tersisa di tangan kapten lingkaran kosong, dan di jembatan tidak ada yang bicara.
 * Satu gambar terakhir di balik air terjun: tangan yang menghantam batu, dan botol yang masih utuh.
 */
import { kneelDown } from 'rigmo/sim/acting/actions';
import { travel } from 'rigmo/sim/acting/travel';
import { capToChest } from 'rigmo/studio/acting/hats';
import { note } from 'rigmo/sim/acting/moveList';
import { bottle, under } from './a_koin';
import { fx } from './air';
import { footing } from './bibir';
import { letGo } from './c_kacau';
import { DROP, fist, FREE } from './i_kapten';
import { captain, cue, jack, rank, ramp, recruit, say, sergeant, show, stage, v, west1, west2, wife, world } from './panggung';

/* ───────── Lingkaran kosong ───────── */
const KOSONG = 100;
show.shot('lingkaran kosong', KOSONG, { fstop: 5, shake: 0.02, cam: [{ f: 0, eye: [8.55, -14.0, 30.7], at: (t) => captain.headAt(t, -0.3), mm: 40, via: 'line' }, { f: KOSONG, eye: [8.62, -13.96, 30.5], mm: 45 }] }, (f) => {
  // Dilihatnya jerat itu dulu. Baru ke bawah.
  captain.gaze(f(-4), (t) => fist(t).add(v(0, -0.35, 0.1)), 0.7, 8).look(f(0), 'bingung.3', 6).look(f(34), 'kesal.2', 8).gaze(f(46), [9.4, -22, 34], 0.85, 12).look(f(54), 'sadar.3', 9).look(f(80), 'kesal.1', 10); cue(FREE + 34, 'tali digenggam', 0.6); cue(FREE + 54, 'tali digenggam', 0.6); cue(f(30), 'tetes', 0.6);
});

/* ───────── Senapan-senapan turun ───────── */
const TURUN = 168, MUDA = 44, ISTRI = 98;
show.shot('senapan turun', TURUN, { setups: [
  { f: 0, name: 'barisan', fstop: 4, cam: [{ f: 0, eye: [-4.86, 1.4, 1.22], at: [-5.42, 1.4, -0.35], mm: 26, via: 'line' }, { f: MUDA, eye: [-4.92, 1.4, 1.14], mm: 27 }] },
  { f: MUDA, name: 'prajurit muda', fstop: 3.2, cam: [{ f: MUDA, eye: [-1.3, 1.16, 1.2], at: (t) => recruit.headAt(t, -0.14), mm: 46, via: 'line' }, { f: ISTRI, mm: 49 }] },
  { f: ISTRI, name: 'istri', fstop: 3.2, cam: [{ f: ISTRI, eye: [-22.2, 1.1, 1.5], at: (t) => wife.headAt(t, -0.12), mm: 46, via: 'line' }, { f: TURUN, eye: [-22.3, 1.04, 1.36], mm: 49 }] },
] }, (f) => {
  const fall = [9, -40, 60] as [number, number, number];
  // Tidak ada yang memberi aba-aba. Kepalanya turun satu per satu.
  rank.forEach((h, i) => h.gaze(f(-20), fall, 0.7, 8).look(f(-10), 'takut.3', 8).look(f(10 + i * 7), 'sedih.1', 12).pose(f(12 + i * 7), { hp: -20, bend: 11 }, 20, 'soft').gaze(f(14 + i * 7), null, 0, 14));
  recruit.gaze(f(-20), fall, 0.8, 8).look(f(-8), 'takut.4', 8, { tear: 0.6 }).look(f(26), 'sedih.2', 10, { tear: 0.9 });
  sergeant.gaze(f(-20), fall, 0.7, 8).look(f(-10), 'takut.3', 8);
  // Topinya dilepas, ditekan ke dadanya.
  const off = f(MUDA + 14); capToChest(stage, recruit, 'rekrut', off, { out: 26 });
  recruit.pose(off + 4, { bend: 8, hp: -12 }, 24, 'soft').gaze(off + 12, null, 0, 16);
  cue(off + 12, 'kain', 0.5);
  // Mereka tidak menahannya lagi. Dia sampai di pagar, mulutnya terbuka, tidak ada yang keluar.
  for (const p of letGo.pins) p.t1 = f(-60);
  wife.pose(f(-58), { L: [0.3, -0.6, 0.5], R: [0.3, -0.6, 0.5], bend: 4 }, 14, 'soft'); const go = travel(wife, f(-56), [[-22.75, -0.52]], { speed: 2.2, turn: 8 });
  // Tangannya di atas pagar. Waktu ia merosot, tangan itu tinggal bergantung di sisi dalamnya.
  const rail = (x: number) => (t: number) => v(x, 1.12, -0.15).lerp(v(x, 1.05, -0.225), ramp(f(ISTRI + 40), f(ISTRI + 56), t));
  wife.pin('L', go.arrive - 6, 1e7, rail(-22.36), { in: 12, out: 8 }).pin('R', go.arrive - 4, 1e7, rail(-23.14), { in: 12, out: 8 }).hand(go.arrive - 8, 'A', 'genggam', 10).gaze(go.arrive - 10, [3, -16, 34], 0.8, 10).pose(go.arrive - 4, { bend: 14, lean: 5 }, 14, 'soft');
  wife.look(f(-20), 'takut.2', 8, { tear: 1 }).look(f(ISTRI + 2), 'sakit.2', 9, { tear: 1, mouthOpen: 0.8 }).look(f(ISTRI + 34), 'sedih.2', 14, { tear: 1, mouthOpen: 0.3 }); wife.tremble(f(ISTRI), f(TURUN), 0.7, 9);
  kneelDown(wife, f(ISTRI + 26), { slow: 1.3, brace: false }); wife.pose(f(ISTRI + 28), { bend: 18, hp: -16 }, 34, 'soft').gaze(f(ISTRI + 34), null, 0, 20);
  for (const [h, x, z] of [[west1, -23.9, -1.75], [west2, -21.7, -1.9]] as const) { travel(h, f(-50), [[x, z]], { speed: 1.2, turn: 10 }); h.pose(f(-44), { bend: 4, L: [0.2, -0.92, 0.1], R: [0.2, -0.92, 0.1], hp: -10 }, 18, 'soft').look(f(-30), 'sedih.1', 10).gaze(f(-30), null, 0, 10); }
});

/* ───────── "Sudah. Tidak ada yang selamat dari situ." ───────── */
const SELAMAT = 138;
show.shot('tidak ada yang selamat', SELAMAT, { fstop: 5.6, shake: 0.02, cam: [{ f: 0, eye: [10.95, -13.78, 30.55], at: (t) => captain.headAt(t, -0.14), mm: 46, via: 'line' }, { f: SELAMAT, eye: [10.85, -13.76, 30.42], mm: 49 }] }, (f) => {
  captain.gaze(f(-6), [9.4, -30, 38], 0.8, 8).look(f(-4), 'kesal.1', 6).look(f(10), 'tenang', 8); say(f(12), 'k_selamat', { nod: 0.2 }); captain.look(f(52), 'licik.1', 12).gaze(f(84), [12, -13.4, 24], 0.7, 14).look(f(92), 'tenang', 10);
  captain.hand(DROP - 5, 'R', 'buka', 6).pose(DROP - 2, { R: [0.22, -0.92, 0.14], re: 0 }, 16, 'soft').hand(DROP + 14, 'R', 'santai', 10); cue(DROP + 9, 'tali di air', 0.7);
  const go = travel(captain, DROP + 16, [[11.4, 28.25], [13.6, 28.5]], { speed: 1.2, swivel: 150, floor: footing }); stage.footsteps(captain, 'sepatu di batu', go.from, go.to, 0.6);
});

/* ───────── Batu basah ───────── */
const BASAH = 144, HANTAM = 34, GENGGAM = 82;
/** Birai di balik air terjun, ruang set: puncak batu tempat tangan kanannya mendarat, dan puncak batu di sebelahnya, tempat botol itu berdiri. */
const SLAP = v(9.62, -21.42, 36.44), GRIP = v(9.64, -21.455, 36.17), REST = v(8.8, -21.49, 36.12);
show.shot('batu basah', BASAH, { fstop: 2.8, shake: 0.03, cam: [{ f: 0, eye: [8.5, -21.34, 34.4], at: [9.2, -21.5, 36.3], mm: 46, via: 'line', focus: () => GRIP }, { f: GENGGAM, eye: [8.56, -21.36, 34.54], mm: 49, focus: () => GRIP, via: 'line' }, { f: BASAH, eye: [8.6, -21.37, 34.66], at: [9.12, -21.5, 36.2], mm: 53, focus: () => REST }] }, (f) => {
  // Cuma air dan gelap. Lalu satu tangan.
  jack.pose(f(-20), { x: 9.17, z: 36.72, y: -24.3, yaw: 180, bend: 16, lean: 0, hp: 6, hy: 0, twist: 0, side: 0, L: [0.2, 0.6, 0.4], R: [0.2, 0.9, 0.3] }, 1, 'cut').pose(f(HANTAM - 11), { y: -23.2 }, 10, 'soft').pose(f(HANTAM + 3), { y: -23.3 }, 9, 'soft').pose(f(HANTAM + 22), { y: -22.86, z: 36.66, bend: 24, hp: -10 }, 26, 'soft').pose(f(GENGGAM + 14), { hp: 2 }, 16, 'soft').pose(f(HANTAM - 9), { re: 0, le: 0 }, 1, 'cut').pose(f(HANTAM + 18), { re: 74 }, 18, 'soft').pose(f(BASAH + 10), { re: 0, le: 0 }, 1, 'cut');
  jack.look(f(0), 'sakit.2', 2, { sweat: 1 }).look(f(GENGGAM + 20), 'takut.4', 12, { sweat: 1, tear: 0.7 }).gaze(f(GENGGAM + 16), () => REST, 0.5, 14);
  // Menghantam, meleset sejengkal, lalu mencengkeram.
  jack.pin('R', f(HANTAM - 9), 1e7, (t) => { const over = ramp(f(HANTAM + 20), f(HANTAM + 38), t), p = SLAP.clone().add(v(0, 0.03 * (1 - ramp(f(HANTAM - 2), f(HANTAM), t)) - 0.03 * ramp(f(HANTAM + 3), f(HANTAM + 10), t), 0.09 * ramp(f(HANTAM + 3), f(HANTAM + 10), t))).lerp(GRIP, over); p.y += 0.06 * Math.sin(Math.PI * over); return p; }, { in: 9, out: 1 }).hand(f(HANTAM - 10), 'R', 'buka', 2, { flex: 30 }).hand(f(HANTAM - 2), 'R', 'rata', 3, { flex: 64 }).hand(f(HANTAM + 6), 'R', 'cakar', 6, { flex: 58 }).hand(f(HANTAM + 22), 'R', 'buka', 8, { flex: 20 }).hand(f(HANTAM + 34), 'R', 'cakar', 6, { flex: 16 }); jack.tremble(f(HANTAM + 10), f(BASAH + 20), 0.8, 9);
  // Kepalan kirinya menyusul, dengan botol itu di dalamnya. Ditaruhnya di atas batu. Masih utuh.
  jack.pin('L', f(GENGGAM - 14), 1e7, (t) => REST.clone().add(v(0, 0.02 + 0.12 * (1 - ramp(f(GENGGAM - 6), f(GENGGAM), t)), 0)), { in: 14, out: 1 }).hand(f(GENGGAM - 20), 'L', 'genggam', 4).hand(f(GENGGAM + 14), 'L', 'apit', 16);
  bottle.grab(f(-18), 1e7, 'L', { off: [0, 0.04, 0.01], ease: 1 }); under.push([f(-20), 1e7, 0.2]);
  cue(f(0), 'di balik air terjun', 1); cue(f(HANTAM), 'tangan di batu', 1); cue(f(GENGGAM), 'botol digenggam', 1); cue(f(GENGGAM + 22), 'napas panjang', 0.8);
  fx.spurt(f(HANTAM), () => world(GRIP), { up: 2.2, wide: 1.4, n: 70, size: 0.009 }).drip(f(HANTAM), f(BASAH), (t) => jack.part('R', t), { rate: 0.8, spread: 0.12, fling: 0.3 }).drip(f(GENGGAM - 10), f(BASAH), (t) => jack.part('L', t), { rate: 1.1, spread: 0.1, fling: 0.3 });
});
note(jack, show.find('batu basah').f(HANTAM), 'mencengkeram tepi', 'satu tangan menghantam batu, meleset, lalu menahan');
