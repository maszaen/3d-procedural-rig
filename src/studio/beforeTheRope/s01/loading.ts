import { Vector3, type Object3D } from 'three';
import { attend, reachPlan, stanceAt, transfer, type Transfer } from '../../performance';
import type { SceneBuilder } from '../../filmKit';
import type { FilmSetActors } from '../../filmSets';
import type { Props } from './set';
import { point, pulse } from './acting';

// Both ends of the move are derived from the crate, including its two rope loops.
export const cargo: Transfer = {
  from: { base: [81.7, 0.42, -131.55], heading: 180 },
  to: { base: [77.8, 0.42, -135.15], heading: 180 },
  marks: [47, 48.25, 56.6, 57.8],
  handle: [0.35, 0.3, 0],
  depth: 0.48,
};

// Don brings the spare rope to the hand truck. Preserve the same grip across the turn.
const pickup = new Vector3(81.7, 0.42, -129.6);
const delivery = new Vector3(80.74, 0.42, -126.99);
const take = reachPlan(new Vector3(82.38, 1.36, -128.6), Math.PI, pickup);
const put = reachPlan(pickup, 0, delivery, take.hand === 0 ? 1 : 0);
const line: Transfer = {
  from: { base: pickup.toArray(), heading: (take.heading * 180) / Math.PI },
  to: { base: delivery.toArray(), heading: (put.heading * 180) / Math.PI },
  marks: [52.35, 53.5, 58.2, 59.25],
  handle: [0, 0.32, 0],
  depth: 0.4,
  hand: take.hand,
};

export function dockTraffic(b: SceneBuilder) {
  const start = stanceAt(cargo.from, cargo.depth),
    end = stanceAt(cargo.to, cargo.depth);
  b.move('lee', 48.6, start.x, start.z, 180, 0.42)
    .path(
      'lee',
      56.3,
      end.x,
      end.z,
      180,
      {
        mode: 'maneuver',
        speed: 1.15,
        via: [
          [81.36, -132.32],
          [78.25, -133.38],
          [77.8, -133.98],
        ],
      },
      0.42,
    )
    .move('lee', 59, end.x, end.z, 180, 0.42)
    .path('lee', 60.95, 78.8, -134.06, 180, { mode: 'bodyAim', speed: 1.12, via: [] }, 0.42)
    .path('lee', 66, 81.5, -131.5, 165, { mode: 'maneuver', speed: 1.5, via: [[80.4, -133.5]] }, 0.42)
    .move('lee', 89, 81.5, -131.5, 165, 0.42);
  // Keep facing Lee while clearing his landing mark, then turn to the yard.
  b.move('murphy', 51.9, 77.8, -135.12, 42, 0.42)
    .path('murphy', 54.1, 77.64, -136, 26, { mode: 'bodyAim', speed: 0.88, via: [] }, 0.42)
    .move('murphy', 59.25, 77.64, -136, 26, 0.42)
    .move('murphy', 60.7, 77.64, -136, -61, 0.42);
  b.move('don', 43.7, 81.45, -122, 175, 0.42)
    .path(
      'don',
      51.1,
      take.feet.x,
      take.feet.z,
      line.from.heading,
      {
        mode: 'maneuver',
        speed: 1.58,
        via: [
          [82.21, -123.8],
          [82.34, -127.35],
          [82.24, -128.55],
        ],
      },
      0.42,
    )
    .move('don', 53.55, take.feet.x, take.feet.z, line.from.heading, 0.42)
    .path(
      'don',
      57.86,
      put.feet.x,
      put.feet.z,
      line.to.heading,
      { mode: 'maneuver', speed: 1.12, via: [[80.65, -128.85]] },
      0.42,
    )
    .move('don', 60.4, put.feet.x, put.feet.z, line.to.heading, 0.42)
    .path(
      'don',
      66.3,
      81.45,
      -122,
      175,
      {
        mode: 'maneuver',
        speed: 1.55,
        via: [
          [81.7, -128.22],
          [82.33, -126.65],
          [82.25, -123.6],
        ],
      },
      0.42,
    );
}

export function workDock(t: number, cast: FilmSetActors, { crate, pail, tin }: Props, coil: Object3D) {
  const { actors } = cast;
  const don = actors.get('don');
  if (!don) return;
  transfer(cast, 'don', coil, line, t);
  attend(don, pickup, t - 50.15, pulse(t, 50.15, 50.65, 53.07, 53.6));
  attend(don, delivery, t - 56.34, pulse(t, 56.34, 56.94, 59.4, 60.3));
  if (t >= 94.4) return;
  const lee = actors.get('lee')!,
    murphy = actors.get('murphy')!;
  transfer(cast, 'lee', crate, cargo, t);
  const landing = new Vector3(...cargo.to.base);
  const destination = landing.clone().setY(1.05);
  const p = (a: number, b: number, c: number, d: number) => pulse(t, a, b, c, d);
  const focus = p(45.3, 45.8, 48.2, 49.1) + p(54.6, 55.7, 59.8, 60.5);
  const ahead = new Vector3(lee.rig.loco.x, 1.62, lee.rig.loco.z).add(
    new Vector3(0, 0, 2).applyAxisAngle(new Vector3(0, 1, 0), lee.rig.loco.heading),
  );
  attend(lee, ahead.lerp(t < 49 ? crate.position : destination, focus), t - 45.3, p(45.3, 45.55, 60.55, 61.2));
  const notice = p(46.7, 47.1, 58.8, 59.55);
  const look = point(lee.view.headGroup).lerp(landing, p(54.35, 54.9, 57.91, 58.45));
  attend(murphy, look, t - 46.7, notice);
  // Lunch stays in his free hand until he notices Billy. No lift-and-replace loop.
  const salute = p(85.78, 86.6, 88.16, 89.05);
  const hand = point(murphy.view.hands[1]);
  pail.position.copy(hand);
  pail.position.y -= 0.17;
  pail.rotation.set(0.11 * salute, murphy.rig.loco.heading + 0.68, 0);
  tin.damage(0);
  if (t > 59.6) attend(murphy, point(actors.get('billy')!.view.headGroup), t - 59.6, p(59.6, 60.45, 88.15, 88.52));
}
