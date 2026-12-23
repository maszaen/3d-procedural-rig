/**
 * horseApproach.ts — The way on foot to a stirrup: around the head or the hindquarters instead of through the horse,
 * and past fences, posts and anything else solid beside it.
 */
import type { Terrain } from './terrain';

type Point = { x: number; z: number };

/** Ground taken up by a standing horse, from its middle, with room for the shoulders of whoever walks past (m). */
const HALF_WIDTH = 0.5;
const FRONT = 1.95;
const BACK = -1.45;
/** Points to walk around it, in the horse's own frame: to its left, forward. */
const CORNERS = [[0.95, 2.2], [-0.95, 2.2], [0.95, -1.7], [-0.95, -1.7]];
/** Walking room needed beside solid things. */
const ROOM = 0.3;

/** Shortest free way from `from` to `to`, without the starting point. Empty if there is none. */
export function routeAroundHorse(
  from: Point, to: Point, horse: Point & { heading: number; groundY: number }, terrain: Terrain,
): { points: Point[]; length: number } {
  const cs = Math.cos(horse.heading), sn = Math.sin(horse.heading);
  const nodes: Point[] = [from, ...CORNERS.map(([l, f]) => ({ x: horse.x + cs * l + sn * f, z: horse.z - sn * l + cs * f })), to];
  const inside = (x: number, z: number) => {
    const dx = x - horse.x, dz = z - horse.z;
    const left = dx * cs - dz * sn, ahead = dx * sn + dz * cs;
    return Math.abs(left) < HALF_WIDTH && ahead < FRONT && ahead > BACK;
  };
  terrain.refY = horse.groundY;
  const free = (a: Point, b: Point) => {
    const length = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(length / 0.15);
    // Whoever already stands close to something may step away from it.
    for (let i = a === from ? Math.ceil(0.35 / 0.15) : 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n;
      if (inside(x, z)) return false;
      const c = terrain.collideCircle(x, z, ROOM);
      const e = terrain.collideElevatedBoxes(c.x, c.z, ROOM, horse.groundY, 0.42);
      if (Math.hypot(e.x - x, e.z - z) > 0.1) return false;
    }
    return true;
  };

  const last = nodes.length - 1;
  const length = nodes.map((_, i) => (i ? Infinity : 0)), before = nodes.map(() => 0), open = new Set(nodes.keys());
  while (open.size) {
    const at = [...open].reduce((a, b) => (length[b] < length[a] ? b : a));
    open.delete(at);
    if (at === last || length[at] === Infinity) break;
    for (const next of open) {
      const via = length[at] + Math.hypot(nodes[next].x - nodes[at].x, nodes[next].z - nodes[at].z);
      if (via < length[next] && free(nodes[at], nodes[next])) {
        length[next] = via;
        before[next] = at;
      }
    }
  }
  if (length[last] === Infinity) return { points: [], length: Infinity };
  const points: Point[] = [];
  for (let i = last; i; i = before[i]) points.unshift(nodes[i]);
  return { points, length: length[last] };
}
