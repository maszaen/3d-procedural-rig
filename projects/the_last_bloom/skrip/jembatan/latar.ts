/** Jembatan · yang hidup di belakang mereka: barisan prajurit bersenapan, penabuh tambur, kuda di ujung jembatan, dan burung di atas air terjun. */
import { Fairground } from 'rigmo/assets/fairground';
import { stand } from 'rigmo/sim/acting/idle';
import { head } from 'rigmo/sim/acting/moves';
import { Crowd } from 'rigmo/studio/acting/crowd';
import { drummer, orderArms } from 'rigmo/studio/acting/drill';
import { captain, cue, jack, sergeant, show, stage } from './panggung';

const crowd = new Crowd(stage), { from, to } = crowd, take = (name: string) => show.find(name).f(-0.5);
/** Di shot ini orangnya berdiri di tempat kamera, jadi ia menyingkir dulu. */
const aside = (h: ReturnType<Crowd['person']>, x: number, shot: string, next: string) => h.pose(take(shot), { x: 60 }, 1, 'cut').pose(take(next), { x }, 1, 'cut');

/* ───────── Barisan ───────── */
const rank: Array<[look: string, x: number, z: number, yaw: number, scale: number]> = [['redrock_veteran', -3.5, -5.35, 12, 1], ['redrock_private', -2.25, -5.45, 6, 1.02], ['redrock_private', 2.9, -5.4, -10, 1.04], ['redrock_veteran', 4.2, -5.3, -16, 0.98]];
rank.forEach(([look, x, z, yaw, scale], i) => {
  const h = crowd.person({ id: `prajurit_${i}`, look, scale, seed: 21 + i * 5, wear: i === 2 ? { hair: '#7a4a28', face: { mustache: '#7a4a28', brow: '#5d3519' } } : i === 3 ? { hair: '#3a2a20', face: { brow: '#2a1d15' } } : {} }, x, z, yaw);
  stand(h, from, to, { at: [head(jack), head(captain), head(sergeant), null], faces: ['tenang', 'bosan.1', 'bingung.3', 'takut.3', 'bosan.4'], every: 62, amp: [0.7, 0.7, 0.45, 0.3][i], hands: 'L' });
  orderArms(stage, h, from, to, { sway: (t) => 0.5 * Math.sin(t * 0.031 + i * 2) });
  // Kapten lewat: punggung ditegakkan satu per satu.
  const t = show.find('jack').f(292 - i * 9);
  h.pose(t, { ox: 0, side: 0, bend: -4, hip: 0.972 }, 7, 'soft').look(t, 'tenang', 5).gaze(t, head(captain), 0.5, 5);
  if (i === 2) h.pose(take('jari'), { x: 2.3 }, 1, 'cut');
});

/* ───────── Tambur: pelan, sampai telapak kapten terangkat ───────── */
const boy = crowd.person({ id: 'penabuh', look: 'redrock_drummer', scale: 0.9, seed: 33 }, 0.95, -5.1, 2), hush = show.at('diam');
const beats: number[] = [];
for (let t = 4, i = 0; t < hush; t += 40, i++) { beats.push(t); if (i % 2) beats.push(t + 20, t + 25); }
// Dari atas awan tamburnya belum terdengar, lalu makin jelas selagi kameranya turun.
const near = (t: number) => { const u = Math.min(1, Math.max(0, (t - show.find('dorong').f(105)) / 160)); return u * u; };
drummer(stage, boy, beats.filter((t) => t < hush), from, to, (t) => { if (near(t) > 0.02) cue(t, 'tambur', (t % 40 === 4 ? 1 : 0.55) * near(t)); });
stand(boy, from, to, { at: [head(jack), head(captain), null], faces: ['tenang', 'takut.3', 'bosan.3'], every: 50, amp: 0.45, hands: '' });
boy.gaze(hush + 3, head(captain), 0.7, 4).look(hush + 4, 'sadar.3', 4);
aside(boy, 0.95, 'hormat', 'koin');
boy.pose(take('jari'), { x: -1.15 }, 1, 'cut');

/* ───────── Sepatu bot kapten: terdengar jauh sebelum orangnya kelihatan, makin dekat makin keras ───────── */
stage.footsteps(captain, 'langkah', show.find('jack').f(90), show.find('hormat').f(240), (t) => Math.min(1, (3.6 / captain.headAt(t).distanceTo(jack.headAt(t))) ** 1.15));

/* ───────── Kuda di ujung barat ───────── */
stage.horse('kuda', { coat: 'bay', x: -9.6, z: -3.4, yaw: 70 }).idle(from, to);
cue(show.find('koin').f(16), 'dengus kuda', 0.6);
const groom = crowd.person({ id: 'penjaga_kuda', look: 'redrock_private', scale: 1, seed: 47 }, -8.35, -4.05, 40);
stand(groom, from, to, { at: [[-9.2, 1.5, -3.2], head(jack), head(captain)], faces: ['tenang', 'bosan.2', 'bingung.3'], every: 54, hands: 'L' });
groom.pin('R', from, to, [-8.72, 1.28, -3.45], { in: 0, out: 0 }).hand(from, 'R', 'cengkeram', 0.1, {}, 'cut');

/* ───────── Burung ───────── */
stage.add((set) => { const sky = new Fairground(set, stage.origin); sky.flock(6, 5, 62); return (t) => sky.update(t); });
