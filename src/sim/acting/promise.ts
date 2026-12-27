import { Vector3 } from 'three';
import { reach } from './curve';
import type { Human, V3 } from './human';
import { note } from './moveList';

interface Partner {
  side: 'L' | 'R';
  elbow: number;
  wrist: { roll: number; flex: number; dev: number };
  approach: V3;
  restRoll: number;
}

interface PromiseBeat {
  offer: number;
  meet: number;
  reply: number;
  lower: number;
  release: number;
  at: Vector3;
  axis: V3;
  first: Partner;
  second: Partner;
}

export function linkPinkies(
  first: Human,
  second: Human,
  beat: PromiseBeat
) {
  const {
    offer, meet, reply, lower, release, at, axis
  } = beat;

  if (
    !(offer + 40 < meet &&
      meet + 12 <= reply &&
      reply + 16 < lower &&
      lower + 10 <= release) ||
    !Number.isFinite(Math.hypot(...axis)) ||
    !Math.hypot(...axis)
  ) {
    throw new Error('Invalid pinky link timing or axis');
  }

  const along = new Vector3(...axis).normalize();

  const ease = (
    t: number,
    from: number,
    span: number
  ) => reach('soft', (t - from) / span);

  const hand = (
    h: Human,
    p: Partner,
    invites: boolean
  ) => {
    const { side, elbow, wrist, restRoll } = p;
    const offset = new Vector3(...p.approach);
    const start = invites ? offer : meet - 42;
    const finish = invites ? release : release + 9;

    const target = (t: number) => {
      const u = invites
        ? ease(t, offer + 10, 44)
        : ease(t, meet - 34, 34);

      const press =
        ease(t, reply, 9) -
        ease(t, reply + 10, 16);

      const down =
        ease(t, lower, release - lower + 6);

      const point =
        at.clone().addScaledVector(offset, 1 - u);

      point.y +=
        0.055 * u * (1 - u) -
        0.007 * press -
        0.065 * down;

      point.addScaledVector(along, 0.008 * press);

      return point.addScaledVector(
        along,
        (invites ? 1 : -1) *
        (0.005 - 0.001 * press)
      );
    };

    h.pose(
      start,
      side === 'R' ? { re: elbow } : { le: elbow },
      invites ? 18 : 14,
      'soft'
    )
    .pin(
      side,
      start + (invites ? 2 : 0),
      finish + 23,
      target,
      {
        in: invites ? 23 : 16,
        out: 23,
        by: 'little'
      }
    )
    .hand(
      start + (invites ? 6 : 0),
      side,
      'kelingking',
      invites ? 21 : 14,
      wrist
    )
    .hand(
      invites ? reply : meet + 1,
      side,
      'berjanji',
      invites ? 10 : 11,
      invites
        ? wrist
        : {
            ...wrist,
            p1: 14,
            p2: 48,
            i1: 62,
            m1: 67,
            r1: 66
          }
    )
    .hand(
      finish,
      side,
      'santai',
      19,
      { roll: restRoll }
    );

    note(
      h,
      start,
      'janji kelingking',
      invites
        ? 'mengajak, membalas, melemas'
        : 'menyambut, menyangga, melepas'
    );
  };

  hand(first, beat.first, true);
  hand(second, beat.second, false);
}
