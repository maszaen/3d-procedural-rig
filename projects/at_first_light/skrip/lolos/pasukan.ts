import { Quaternion, Vector3 } from 'three';
import { silverDollar } from 'rigmo/assets/fieldProps';
import { Fairground } from 'rigmo/assets/fairground';
import { stand } from 'rigmo/sim/acting/idle';
import { head } from 'rigmo/sim/acting/moves';
import { Crowd } from 'rigmo/studio/acting/crowd';
import { drummer, orderArms } from 'rigmo/studio/acting/drill';
import { v } from '../jembatan/redrock';
import { stage, FLICK, OFF, captain, sergeant, recruit, jack, cue, inSet } from './panggung';

const height = 4.12,
  flight = 48 * Math.sqrt((2 * height) / 9.81);
function trajectory(t: number) {
  const u = Math.min(1, Math.max(0, (t - FLICK) / flight));
  return captain
    .pinched('R', FLICK, 0.019)
    .p.lerp(captain.part('R', FLICK + flight), u)
    .add(v(0, 4 * height * u * (1 - u), 0));
}
const follow = (t: number) => inSet(trajectory(t));
export function coinFlight() {
  captain
    .pose(FLICK - 14, { R: [0.21, 0.1, 0.63], re: 0, hip: 0.93 }, 10, 'soft')
    .wrist(FLICK - 12, 'R', { roll: 3, flex: -8 }, 8)
    .pose(FLICK - 4, { R: [0.21, 0.66, 0.47], hip: 0.968 }, 6, 'soft')
    .hand(FLICK, 'R', 'buka', 4, { roll: -78, flex: -4 })
    .pose(FLICK + 6, { R: [0.19, 0.16, 0.64] }, 14, 'soft')
    .gaze(FLICK - 4, null, 0, 3)
    .pose(FLICK + 1, { hp: 39, lean: -9 }, 10, 'soft')
    .pose(FLICK + 32, { hp: 18, lean: -4 }, 9, 'soft');
  stage.things.prop(silverDollar, (t) => {
    const first = captain.pinched('R', Math.min(t, FLICK), 0.019);
    const q = first.q;
    if (t < FLICK) {
      const x = v(1, 0, 0).applyQuaternion(q).y,
        y = v(0, 1, 0).applyQuaternion(q).y;
      return {
        ...captain.pinched('R', t, 0.019, { turn: (Math.atan2(-x, y) * 180) / Math.PI + 5 * Math.sin((2314 + t) * 0.09) }),
        s: 1.45,
      };
    }
    if (t > FLICK + flight) return null;
    return {
      p: trajectory(t),
      q: q.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0.5, 0, 0.86).normalize(), ((t - FLICK) / flight) * Math.PI * 9)),
      s: 1.45,
    };
  });
  cue(FLICK, 'koin dijentik', 1);
  sergeant.gaze(FLICK, follow, 0.89, 5).look(FLICK + 3, 'sadar.3', 5);
  recruit
    .gaze(FLICK - 4, head(captain), 0.65, 5)
    .gaze(FLICK + 2, follow, 0.92, 5)
    .pose(FLICK + 2, { bend: -7 }, 8, 'soft');
  for (const h of [sergeant, recruit, captain]) h.gaze(OFF + 2, [1, 1, 4.5], 0.9, 9).look(OFF + 3, 'sadar.2', 5);
}
export function observers() {
  const crowd = new Crowd(stage),
    { from, to } = crowd;
  const rank: Array<[look: string, x: number, z: number, yaw: number, scale: number]> = [
    ['redrock_veteran', -3.5, -5.35, 12, 1],
    ['redrock_private', -2.25, -5.45, 6, 1.02],
    ['redrock_private', 2.3, -5.4, -10, 1.04],
    ['redrock_veteran', 4.2, -5.3, -16, 0.98],
  ];
  rank.forEach(([look, x, z, yaw, scale], i) => {
    const h = crowd.person(
      {
        id: `prajurit_${i}`,
        look,
        scale,
        seed: 21 + i * 5,
        wear:
          i === 2
            ? { hair: '#7a4a28', face: { mustache: '#7a4a28', brow: '#5d3519' } }
            : i === 3
              ? { hair: '#3a2a20', face: { brow: '#2a1d15' } }
              : {},
      },
      x,
      z,
      yaw
    );
    stand(h, from, FLICK - 14, {
      at: [head(jack), head(captain), head(sergeant), null],
      faces: ['tenang', 'bosan.1', 'bingung.3', 'takut.3', 'bosan.4'],
      every: 62,
      amp: [0.55, 0.7, 0.45, 0.3][i],
      hands: 'L',
    });
    orderArms(stage, h, from, to, { sway: (t) => 0.5 * Math.sin(t * 0.031 + i * 2) });
    h.gaze(FLICK - 11, head(captain), 0.6, 8)
      .gaze(FLICK + 1 + (i % 3), follow, 0.86, 6)
      .gaze(OFF + 5 + i, [1, 1, 4], 0.7, 8);
  });
  const boy = crowd.person({ id: 'penabuh', look: 'redrock_drummer', scale: 0.9, seed: 33 }, -1.15, -5.1, 2);
  drummer(stage, boy, [], from, to, () => {});
  stand(boy, from, FLICK - 9, { at: [head(jack), head(captain)], hands: '' });
  boy.gaze(FLICK + 2, follow, 0.86, 6).gaze(OFF + 5, head(jack), 0.6, 8);
  stage.horse('kuda', { coat: 'bay', x: -9.6, z: -3.4, yaw: 70 }).idle(from, to);
  const groom = crowd.person({ id: 'penjaga_kuda', look: 'redrock_private', scale: 1, seed: 47 }, -8.35, -4.05, 40);
  stand(groom, from, FLICK - 10, {
    at: [[-9.2, 1.5, -3.2], head(jack), head(captain)],
    faces: ['tenang', 'bosan.2', 'bingung.3'],
    every: 54,
    hands: 'L',
  });
  groom.pin('R', from, to, [-8.72, 1.28, -3.45], { in: 0, out: 0 }).hand(from, 'R', 'cengkeram', 0.1, {}, 'cut');

  /* ───────── Burung ───────── */
  stage.add((set) => {
    const sky = new Fairground(set, stage.origin);
    sky.flock(6, 5, 62);
    return (t) => sky.update(t);
  });
  groom.gaze(FLICK + 2, follow, 0.8, 9);
}
