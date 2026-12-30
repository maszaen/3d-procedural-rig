import { Vector3, Quaternion } from 'three';
import { smoothstep } from '../mathx';
import { DIM } from '../dims';
import type { Human } from './human';
import { note } from './moveList';
import { rebuildDerivedJoints } from '../worldPose';

/** Buka lingkaran di kerah sebelum mengangkatnya. Titik genggam dan mesh memakai kurva yang sama. */
export function liftLoop(h: Human, start: number, release: number, side: number, beam: Vector3) {
  const a = (side * Math.PI) / 180 + Math.PI,
    r = (DIM.headR + 0.069) * h.home.scale;
  const at = (t: number) => {
    const weight = smoothstep(start, start + 4, t);
    if (!weight) return { weight, knot: beam, ring: () => beam };
    const held = Math.min(release, t),
      u = smoothstep(start + 3, release, held);
    const center = h.part('chest', held, [0, 0.02, 0]).lerp(h.part('head', held).add(new Vector3(0, r + 0.027, 0)), u);
    const q = h.facing('chest', held);
    const radial = (w: number) => {
      const v = new Vector3(-Math.sin(w), 0, Math.cos(w)).applyQuaternion(q);
      v.y *= 1 - 0.81 * u;
      return v.normalize().multiplyScalar(r);
    };
    const knot = center.clone().add(radial(a)),
      dt = (t - held) / 24;
    // Sesudah lepas, jatuh sampai tali tegang, lalu berayun ke bawah balok.
    const swing = 1 - Math.exp(-dt * 0.72) * Math.cos(dt * 2.3);
    knot.x += (beam.x - knot.x) * swing - 1.19 * Math.sin(dt * 2.13) * Math.exp(-dt * 0.88);
    knot.z += (beam.z - knot.z) * swing - 1.78 * Math.sin(dt * 2.21) * Math.exp(-dt * 0.73);
    knot.y -= 0.53 * smoothstep(0.105, 0.62, dt) - 0.17 * Math.sin(dt * 2.21) ** 2 * Math.exp(-dt * 0.73);
    const turn = smoothstep(0.1, 0.53, dt);
    const down = new Vector3(0, -1, 0);
    const axis = radial(a).normalize().cross(down).normalize();
    const ring = (w: number) => {
      const d = radial(w).sub(radial(a));
      return d.applyAxisAngle(axis, (-Math.PI / 2) * turn).add(knot);
    };
    return { weight, knot, ring };
  };
  const grip = (t: number) => at(Math.max(start + 0.01, Math.min(t, release))).ring(0.46 + 0.42 * smoothstep(start + 5, release - 4, t));
  h.pose(start - 11, { R: [0.69, -0.46, 0.18], re: 20 }, 8, 'soft')
    .hand(start - 9, 'R', 'buka', 6, { roll: -55, flex: 4 })
    .pin('R', start - 7, release + 3, grip, { space: 'world', by: 'palm', in: 9, out: 3 })
    .hand(start, 'R', 'genggam', 4, { roll: -60, flex: 12 })
    .pose(start, { re: 43, bend: 13, hp: -16 }, 10, 'soft')
    .pose(release - 6, { bend: 25, hp: -20, re: 20 }, 7, 'soft')
    .pose(release - 3, { R: [0.81, 0.33, 0.25] }, 4, 'soft')
    .hand(release - 1, 'R', 'buka', 4, { roll: -36 });
  note(h, start, 'angkat jerat', 'tangan kanan, menunduk');
  return at;
}

/** Sudut absolut dari kaki ke kepala lalu lengan, di bidang vertikal. x rekaman = +z set. */
export type DiveTrack = {
  from: number;
  fps: number;
  height: number;
  impact: number;
  meta: { tOff: number; tWater: number };
  samples: number[][];
};
export function diveSample(track: DiveTrack, f: number) {
  const u = Math.min(track.samples.length - 1, Math.max(0, f - track.from)),
    i = Math.floor(u),
    a = track.samples[i],
    b = track.samples[i + 1];
  return !b || i === u ? a : a.map((x, k) => x + (b[k] - x) * (u - i));
}

/** Retarget rekaman satu salto ke tulang pemeran. Pertahankan sudut, poros telapak dan lintasan pinggul dari simulasi. */
export function backflip(h: Human, track: DiveTrack, edge: number) {
  const base = h.space!,
    from = track.from,
    release = track.impact + (track.meta.tOff - track.meta.tWater) * track.fps;
  const along = (a: number, len: number) => new Vector3(0, len * Math.sin(a), len * Math.cos(a));
  const side = new Vector3(1, 0, 0),
    up = new Vector3(0, 1, 0);
  const pitch = (a: number) =>
    new Quaternion().setFromAxisAngle(side, Math.PI / 2 - a).multiply(new Quaternion().setFromAxisAngle(up, Math.PI));
  const weight = (f: number) => smoothstep(from, from + 9, f);
  // Panjang dari ujung sepatu ke pinggul berbeda antara model 2D dan 3D.
  const support = (a: number[]) =>
    along(a[0], DIM.footLen)
      .add(along(a[1], DIM.shin))
      .add(along(a[2], DIM.thigh))
      .add(new Vector3(0, 0.035, edge - 0.015));
  const flight = (a: number[]) => new Vector3(0, a[9] - track.height, a[8] + edge);
  const atOff = diveSample(track, release),
    bias = support(atOff).sub(flight(atOff));
  const entry = diveSample(track, track.impact);
  const sinking = support(entry).y - entry[9];
  const root = (f: number) => {
    const a = diveSample(track, f);
    if (f <= release) return support(a);
    const offset = bias.clone().lerp(new Vector3(0, sinking, 0), smoothstep(release, track.impact, f));
    return flight(a).add(offset);
  };
  const home = new Vector3(0, DIM.ankleH + DIM.L, h.home.z);
  h.space = (f) => {
    const m = base(Math.min(f, release));
    if (f <= from) return m;
    const shift = root(f).sub(home).multiplyScalar(weight(f));
    return m.clone().setPosition(new Vector3().setFromMatrixPosition(m).add(shift));
  };
  h.recordedPose = (f, wp, hands) => {
    if (f <= from) return;
    const a = diveSample(track, f),
      w = weight(f),
      m = h.space!(f);
    const torso = along(a[3], 0.28).add(along(a[4], 0.22));
    wp.torsoQ.slerp(pitch(Math.atan2(torso.y, torso.z)), w);
    wp.headQ.slerp(pitch(a[5]), w);
    wp.pelvis.lerp(new Vector3(0, h.home.y + home.y, home.z).applyMatrix4(m), w);
    for (const i of [0, 1] as const) {
      const sign = i ? 1 : -1;
      const hip = wp.pelvis.clone().addScaledVector(side, sign * DIM.hipHalf);
      const shoulder = new Vector3(-sign * DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0).applyQuaternion(wp.torsoQ).add(wp.pelvis);
      const knee = hip.sub(along(a[2], DIM.thigh)),
        ankle = knee.clone().sub(along(a[1], DIM.shin));
      const elbow = shoulder.add(along(a[6], DIM.upperArm));
      wp.knee[i].lerp(knee, w);
      wp.ankle[i].lerp(ankle, w);
      wp.toe[i].lerp(ankle.clone().sub(along(a[0], DIM.footLen)), w);
      wp.elbow[i].lerp(elbow, w);
      wp.hand[i].lerp(elbow.clone().add(along(a[7], 0.252)), w);
      hands[i].slerp(new Quaternion().setFromAxisAngle(side, -a[7]), w);
    }
    rebuildDerivedJoints(wp);
  };
  note(h, from, 'salto mundur', 'rekaman satu putaran, jatuh dari tepi');
}
