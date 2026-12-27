import type { Vector3 } from 'three';
import { depth, JOINT } from '../../sim/acting/anatomy';
import type { Human, Touch } from '../../sim/acting/human';
import { DIM } from '../../sim/dims';

export interface Contact {
  a: string;
  b: string;
  from: number;
  to: number;
  max: number;
}

/** One instance per camera cut. Distances use rig points in metres. */
export function inspectMotion(contacts: Contact[] = []) {
  const peaks: Record<string, { frame: number; value: number; limit: number; count: number }> = {};
  const distances: { frame: number; a: string; b: string; distance: number }[] = [];
  const history = new Map<string, { frame: number; p: Vector3; v?: Vector3 }>();
  const holds = new Map<Contact, Vector3>();
  const sync = new Map<string, number>();
  const ropes = new WeakMap<object, { frame: number; length: number; id: number }>();
  let serial = 0;
  function check(key: string, frame: number, value: number, limit: number) {
    if (!Number.isFinite(value)) throw Error('Invalid measurement: ' + key);
    if (value <= limit) return;
    const old = peaks[key];
    if (!old || value > old.value) peaks[key] = { frame, value, limit, count: old?.count ?? 0 };
    peaks[key].count++;
  }
  function rope(obj: object, frame: number, length: number) {
    const old = ropes.get(obj),
      id = old?.id ?? ++serial;
    if (old?.frame === frame - 1) check('rope ' + id + ' length change', frame, Math.abs(length - old.length), 0.08);
    ropes.set(obj, { frame, length, id });
  }
  function sample(frame: number, t: number, people: Map<string, Human>) {
    function track(key: string, p: Vector3, speed: number, accel: number) {
      const last = history.get(key);
      const v = last?.frame === frame - 1 ? p.clone().sub(last.p) : undefined;
      history.set(key, { frame, p, v });
      if (v) {
        check(key + ' speed', frame, v.length(), speed);
        if (last?.v) check(key + ' acceleration', frame, v.distanceTo(last.v), accel);
      }
      return v;
    }
    for (const [id, h] of people) {
      const bones = h.bones(t);
      track(id + ' head', bones[1][1], h.elastic ? 1.2 : 0.42, 0.16);
      if (h.sight.on) check(id + ' gaze', frame, h.sight.miss, 14);
      const [left, right] = ([0, 1] as const).map((i) => {
        const base = i ? 8 : 2,
          k = id + (i ? '.R' : '.L');
        const [, shoulder, elbow] = bones[base],
          wrist = bones[base + 1][2],
          ankle = bones[base + 5][1];
        check(k + ' slip', frame, h.slip[i], 0.03);
        check(k + ' elbow', frame, (elbow.clone().sub(shoulder).angleTo(wrist.clone().sub(elbow)) * 180) / Math.PI, JOINT.elbow + 1);
        const floor = h.surface?.(ankle.x, ankle.z, h.get('y', t)) ?? 0;
        const height = ankle.y - DIM.ankleH * h.home.scale - floor;
        check(k + ' below ground', frame, -height, 0.025);
        if (Math.abs(height) < 0.008) track(k + ' planted foot', ankle, 0.018, 0.035);
        return track(k + ' wrist', wrist, 0.45, 0.18);
      });
      // Simultaneous movement includes two hands approaching each other.
      const together = left && right && left.length() > 0.015 && right.length() > 0.015;
      const n = together ? (sync.get(id) ?? 0) + 1 : 0;
      sync.set(id, n);
      check(id + ' synchronous wrists', frame, n, 5);
      for (const bone of bones) {
        const name = bone[0];
        if (/^(tangan|lengan bawah)/.test(name) && h.holding(name.endsWith('kanan') ? 1 : 0, t)) continue;
        for (const solid of h.solids)
          check(
            id + ' ' + name + ' / ' + solid.name,
            frame,
            depth(bone, solid),
            (solid.soft ?? 0) + (name.startsWith('kaki') ? 0.026 : 0.014)
          );
      }
    }
    function point(key: string) {
      const [id, part, by] = key.split('.'),
        h = people.get(id);
      if (!h) throw Error('Missing actor ' + id + ' at ' + frame);
      if (/^[^.]+\.[LR]\.(little|palm|index|pinch|wrist)$/.test(key)) return h.contact(part as 'L' | 'R', t, by as Touch);
      if (/^[^.]+\.(head|chest|pelvis|RF|LF)$/.test(key)) return h.part(part as Parameters<Human['part']>[0], t);
      throw Error('Invalid contact ' + key);
    }
    for (const c of contacts)
      if (frame >= c.from && frame <= c.to) {
        const { a, b } = c,
          p = point(a);
        if (b === 'hold' && !holds.has(c)) holds.set(c, p.clone());
        const distance = p.distanceTo(b === 'hold' ? holds.get(c)! : point(b));
        distances.push({ frame, a, b, distance });
        check(a + ' / ' + b + ' gap', frame, distance, c.max);
      }
  }
  return { sample, rope, peaks, distances };
}
