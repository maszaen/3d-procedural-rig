import { CatmullRomCurve3, Vector3 } from 'three';
import type { Locomotion } from '../sim/locomotion';
import { FPS, type Move } from './scene';

export type PointXZ = [number, number];
export interface ActorPath {
  mode: 'maneuver' | 'bodyAim';
  via: PointXZ[];
  /** Upper bound in m/s. Playback still obeys the locomotor's acceleration limits. */
  speed: number;
}

export function validActorPath(path: ActorPath) {
  return (
    !!path &&
    (path.mode === 'bodyAim' || path.mode === 'maneuver') &&
    Number.isFinite(path.speed) &&
    path.speed >= 0.2 &&
    path.speed <= (path.mode === 'bodyAim' ? 2 : 7) &&
    Array.isArray(path.via) &&
    path.via.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
  );
}

const rad = Math.PI / 180;
const at = ([x, z]: PointXZ) => new Vector3(x, 0, z);

/** Arc-length samples. The two passes bound speed before a corner, not after it. */
export function planPath(start: PointXZ, end: PointXZ, path: ActorPath) {
  const points = [start, ...path.via, end].map(at).filter((p, i, a) => !i || p.distanceTo(a[i - 1]) > 0.001);
  if (points.length < 2) return { points, seconds: [0], minimum: 0 };
  const curve = new CatmullRomCurve3(points);
  const n = Math.min(4096, Math.max(8, Math.ceil(curve.getLength() / 0.065)));
  curve.arcLengthDivisions = Math.max(200, n * 2);
  const samples = curve.getSpacedPoints(n);
  const ds = samples.map((p, i) => (i ? p.distanceTo(samples[i - 1]) : 0));
  const cap = Math.max(0.2, Math.min(path.speed, path.mode === 'bodyAim' ? 2 : 7));
  const v = samples.map((p, i) => {
    if (!i || i === n) return 0;
    const turn = p
      .clone()
      .sub(samples[i - 1])
      .angleTo(samples[i + 1].clone().sub(p));
    const radius = (ds[i] + ds[i + 1]) / (4 * Math.max(0.00001, Math.sin(turn * 0.5)));
    return Math.min(cap, Math.sqrt(2.4 * radius));
  });
  for (let i = 1; i <= n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * 3.2 * ds[i]));
  for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 3.8 * ds[i + 1]));
  const seconds = [0];
  for (let i = 1; i <= n; i++) seconds.push(seconds[i - 1] + (2 * ds[i]) / Math.max(0.001, v[i] + v[i - 1]));
  return { points: samples, seconds, minimum: seconds[n] };
}

/** Drive normal 120 Hz steps. Never key the root position or teleport to catch up. */
export class PathDrive {
  private route;
  private index = 1;
  private factor;
  private cap;
  private lock;
  private last;
  constructor(
    l: Locomotion,
    private move: Move,
    private start: number,
  ) {
    const path = move.path!;
    this.route = planPath([l.x, l.z], [move.x, move.z], path);
    this.cap = Math.min(path.speed, path.mode === 'bodyAim' ? 2 : 7);
    this.lock = path.mode === 'bodyAim' ? move.heading * rad : null;
    // Leave time for the final support step and turn in place.
    this.factor = Math.min(1, this.route.minimum / Math.max(1 / FPS, (move.frame - start) / FPS - 0.35));
    this.last = this.route.points.length - 1;
  }
  /** false hands the final foot plant off to the playtest stop planner. */
  drive(l: Locomotion, frame: number) {
    const { points, seconds } = this.route;
    const { x, z, heading, y } = this.move;
    const t = ((frame - this.start) / FPS + 0.19) * this.factor;
    while (this.index < this.last && seconds[this.index] < t) this.index++;
    l.faceTo(this.lock);
    if (
      !this.last ||
      (this.index === this.last && t >= seconds[this.last]) ||
      (this.index >= this.last - 4 && Math.hypot(x - l.x, z - l.z) < 0.32)
    ) {
      if (Math.hypot(x - l.x, z - l.z) < 0.035) l.setVelocity(0, 0);
      else l.moveTo(x, z, Math.min(this.cap, Math.max(0.5, l.speed)), false, y);
      if (l.cmd.mode === 'none') l.faceTo(heading * rad);
      return false;
    }
    const i = this.index;
    const u = (t - seconds[i - 1]) / Math.max(1e-6, seconds[i] - seconds[i - 1]);
    const goal = points[i - 1].clone().lerp(points[i], u);
    const dx = goal.x - l.x,
      dz = goal.z - l.z;
    // If a solid blocks the authored curve, return control to normal A* navigation
    // instead of accelerating through the missed marks as the deadline passes.
    if (
      Math.hypot(dx, dz) > Math.max(0.58, l.speed * 0.4) &&
      l.nav &&
      !l.nav.segmentClear(l.x, l.z, l.groundS.value, goal.x, goal.z)
    ) {
      l.moveTo(x, z, this.cap, false, y);
      return false;
    }
    const k = Math.min(1 / 0.19, this.cap / Math.max(0.001, Math.hypot(dx, dz)));
    l.setVelocity(dx * k, dz * k);
    return true;
  }
}

interface Walker {
  loco: Locomotion;
  commands: Map<number, Move>;
  targetHeadingRad: number | null;
  drive?: PathDrive;
}

/** One dispatcher for both the humans-only and mixed horse/human tick loops. */
export function directWalk(a: Walker, f: number) {
  const l = a.loco,
    to = a.commands.get(f);
  if (to) {
    a.drive = undefined;
    a.targetHeadingRad = to.heading * rad;
    const dist = Math.hypot(to.x - l.x, to.z - l.z);
    if (to.path) a.drive = new PathDrive(l, to, f);
    else if (dist > 8.5 && to.frame - f <= 2) {
      l.reset(to.x, to.z, a.targetHeadingRad, to.y);
      l.faceTo(a.targetHeadingRad);
    } else if (dist > 0.2) {
      l.faceTo(to.strafe ? a.targetHeadingRad : null);
      l.moveTo(to.x, to.z, ((dist * FPS) / Math.max(1, to.frame - f)) * 1.15, false, to.y);
    } else {
      l.stopCommand();
      l.faceTo(a.targetHeadingRad);
    }
  }
  if (a.drive) {
    if (a.drive.drive(l, f)) return;
    a.drive = undefined;
  }
  if (l.cmd.mode === 'none' && a.targetHeadingRad !== null) l.faceTo(a.targetHeadingRad);
}
