/** Browser test. Use a fresh paused Silver Cut stage after the map finishes loading.
 * (await import('/scripts/test-dock-motion.ts')).verifyDockMotion(stage)
 * The forward pass steps the actual cast, then the backward pass reads the simulation cache.
 */
import { Vector3, type Object3D } from 'three';
import type { RigmoStage } from '../src/studio/rigmoStage';
import type { FilmSetActors } from '../src/studio/filmSets';
import { SILVER_CUT } from '../src/studio/beforeTheRope/s01/marks';
import { FPS } from '../src/studio/scene';

export function verifyDockMotion(stage: RigmoStage) {
  const { engine, session } = stage;
  if (session.project.id !== SILVER_CUT || engine.mapLoad.active) throw Error('Load Silver Cut first');
  const cast = stage as unknown as {
    slots: FilmSetActors['actors'];
    horseSlots: FilmSetActors['horses'];
    lastInputAt: number;
  };
  const pos = (o: Object3D) => o.getWorldPosition(new Vector3());
  const first = 44 * FPS,
    end = 61 * FPS;
  let grip = 0,
    replay = 0,
    travel = 0;
  const forward: number[][] = [];
  const heads: number[][] = [];
  function sample(f: number, live: boolean) {
    // Suppress speculative baking. No changes to the normal per-frame integrator.
    cast.lastInputAt = performance.now();
    session.seek(f);
    stage.beforeFrame(performance.now());
    const t = engine.timeline.filmTimeSec();
    engine.world.updateDynamic(t, t);
    stage.afterPose();
    engine.scene.updateMatrixWorld();
    const lee = cast.slots.get('lee')!.view,
      don = cast.slots.get('don')!.view;
    const murphy = cast.slots.get('murphy')!.view;
    const crate = engine.scene.getObjectByName('Loading crate')!;
    const line = engine.scene.getObjectByName('Deck line')!;
    if (f >= 47 * FPS && f <= 57.8 * FPS) {
      for (const i of [0, 1]) {
        const handle = crate.localToWorld(new Vector3(i ? -0.35 : 0.35, 0.3, 0));
        grip = Math.max(grip, pos(lee.hands[i]).distanceTo(handle));
      }
    }
    if (f >= 52.35 * FPS && f <= 59.25 * FPS)
      grip = Math.max(grip, pos(don.hands[0]).distanceTo(line.localToWorld(new Vector3(0, 0.32, 0))));
    const horses = Array.from(cast.horseSlots.values(), (h) => h.model.headGroup);
    if (live) horses.forEach((head, i) => (heads[i] ??= []).push(pos(head).y));
    const objects = [
      crate,
      line,
      murphy.pelvisCap,
      lee.pelvisCap,
      ...lee.hands,
      ...lee.ankles,
      lee.headGroup,
      murphy.headGroup,
      don.pelvisCap,
      ...don.hands,
      ...horses,
    ];
    const values = objects.flatMap((o) => pos(o).toArray());
    if (!values.every(Number.isFinite) || !(grip < 0.005)) throw Error('Broken pose or grip at frame ' + f);
    return values;
  }
  const at = (row: number[], i: number) => new Vector3().fromArray(row, i * 3);
  for (let f = first; f < end; f++) {
    const row = sample(f, true),
      prev = forward.at(-1);
    if (prev)
      for (const i of [0, 1]) {
        travel = Math.max(travel, at(row, i).distanceTo(at(prev, i)));
        if (travel > 0.14) throw Error('Discontinuous cargo at ' + f);
      }
    forward.push(row);
  }
  const last = forward.at(-1)!;
  if (
    at(last, 0).distanceTo(new Vector3(77.8, 0.42, -135.15)) > 0.002 ||
    at(last, 1).distanceTo(new Vector3(80.74, 0.42, -126.99)) > 0.002 ||
    at(last, 2).distanceTo(at(forward[0], 2)) < 0.75
  )
    throw Error('Missed delivery or clearance');
  if (heads.length !== 3) throw Error('Missing horses');
  for (const [i, a] of heads.entries())
    for (const b of heads.slice(i + 1)) {
      if (!a.some((y, j) => Math.abs(y - a[0] - (b[j] - b[0])) > 0.002)) throw Error('Synchronized horses');
    }
  for (let f = end - 1; f >= first; f--) {
    const row = sample(f, false);
    row.forEach((v, i) => {
      replay = Math.max(replay, Math.abs(v - forward[f - first][i]));
    });
    if (replay > 0.001) throw Error('Cache mismatch at ' + f);
  }
  return { frames: forward.length, maxGripError: grip, maxReplayError: replay, maxPropStep: travel };
}
