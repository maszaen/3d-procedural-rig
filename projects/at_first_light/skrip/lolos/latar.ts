/** Lolos · yang hidup di sekitar mereka: barisan prajurit, penabuh, kuda dan perawatnya, burung. */
import { Fairground } from 'rigmo/assets/fairground';
import { stand } from 'rigmo/sim/acting/idle';
import { head } from 'rigmo/sim/acting/moves';
import { drummer, orderArms } from 'rigmo/studio/acting/drill';
import { far as west, HUSH } from './b_teriak';
import { bolt } from './c_kacau';
import { boy, captain, crowd, cue, groom, horse, jack, rank, sergeant, show, stage } from './panggung';

const far = () => west;

const { from } = crowd, end = show.length + 30, calm = bolt.o.startle;
rank.forEach((h, i) => {
  stand(h, from, HUSH - 4, { at: [head(jack), head(captain), head(sergeant), null], faces: ['tenang', 'bosan.1', 'bingung.3', 'takut.3', 'bosan.4'], every: 62, amp: [0.55, 0.7, 0.45, 0.3][i], hands: 'L' });
  // Prajurit yang mengadang kudanya melepaskan senapannya lebih dulu. Yang lain menyilangkannya di dada waktu kudanya lewat.
  orderArms(stage, h, from, calm + (i === 1 ? 30 : 60), { sway: (t) => 0.5 * Math.sin(t * 0.031 + i * 2) });
});
const beats: number[] = [];
for (let t = 12, i = 0; t < HUSH; t += 40, i++) { beats.push(t); if (i % 2) beats.push(t + 20, t + 25); }
drummer(stage, boy, beats.filter((t) => t < HUSH), from, end, (t) => cue(t, 'tambur', 0.8));
boy.gaze(HUSH + 2, far, 0.95, 6).look(HUSH + 3, 'sadar.3', 5);
stand(boy, from, HUSH - 4, { at: [head(jack), head(captain), null], faces: ['tenang', 'takut.3', 'bosan.3'], every: 50, amp: 0.45, hands: '' });
// Kuda dan perawatnya tenang sampai kudanya kaget.
horse.idle(from, calm);
stand(groom, from, calm - 6, { at: [[-9.2, 1.5, -3.2], head(jack), head(captain)], faces: ['tenang', 'bosan.2', 'bingung.3'], every: 54, hands: 'L' });
stage.add((set) => { const sky = new Fairground(set, stage.origin); sky.flock(6, 5, 62); return (t) => sky.update(t); });
