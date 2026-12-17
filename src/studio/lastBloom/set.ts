import { sampler } from './sample';
import * as T from 'three';
import { FaceRig } from '../../sim/face';
import { registerFilmSet, type FilmSetWorld, type FilmSetActors } from '../filmSets';
import { Terrain } from '../../sim/terrain';
import { Train, EXPRESS_CAR, DECK } from '../../sim/train';
import { addTrain } from '../../sim/trainModel';
import { bake } from './ride';
import { animate, goldAt } from './action';
import { id, service, S, approach, car } from './marks';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
function box(
  p: T.Object3D,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
  color: number,
  metal = 0,
) {
  const m = new T.Mesh(
    new T.BoxGeometry(a, b, c),
    new T.MeshStandardMaterial({ color, metalness: metal, roughness: 0.58 }),
  );
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  p.add(m);
  return m;
}
export function stage(world: FilmSetWorld) {
  const set = new T.Group();
  set.name = 'Copper Valley • Bloom unit';
  world.scene.add(set);
  // Dedicated train so scrubbing never mutates a Playtest consist or its timetable.
  const train = new Train(new Terrain());
  train.frames.splice(EXPRESS_CAR + 1);
  const sync = addTrain(set, train, service);
  // Only replace the scheduled train, never the map. Restore the same groups on exit.
  const scheduled = world.root.children
    .filter((o) => o.name.startsWith('Copper Valley No. 27 · '))
    .map((o) => [o, o.visible] as const);
  const paint = new Map<T.Material & { color: T.Color }, T.Color>();
  // A black overcoat on Midnight's existing Playtest grulla textures.
  function midnight(model: T.Group) {
    const painted = new Set<T.Material>();
    model.traverse((o) => {
      if (o instanceof T.Mesh && o.material?.map && o.material.color && !painted.has(o.material)) {
        painted.add(o.material);
        paint.set(o.material, o.material.color.clone());
        o.material.color.setHex(0x423e49);
      }
    });
  }
  const chest = new T.Group();
  set.add(chest);
  const dark = 0x2f211b,
    brass = 0xc98934;
  box(chest, 0, 0.289, 0, 0.66, 0.57, 0.87, 0x643824);
  for (let j = 0; j < 4; j++) box(chest, 0, 0.08 + j * 0.138, 0, 0.68, 0.117, 0.9, 0x995029 + j * 0x050300);
  for (const j of [-1, 1]) {
    box(chest, 0, 0.33, j * 0.365, 0.705, 0.666, 0.079, dark);
    box(chest, 0, 0.6, j * 0.365, 0.72, 0.042, 0.085, brass, 0.4);
    for (const l of [-1, 1]) box(chest, l * 0.33, 0.62, 0, 0.046, 0.117, 0.941, dark);
  }
  box(chest, 0, 0.575, 0, 0.65, 0.02, 0.84, 0x381520);
  box(chest, 0.356, 0.42, 0, 0.035, 0.153, 0.142, brass, 0.4);
  const ingot = (obj: T.Object3D, x: number, y: number, z: number) => {
    const m = box(obj, x, y, z, 0.12, 0.068, 0.215, 0xffbd29, 0.22);
    m.material.emissive.setHex(0x8b4100);
    return m;
  };
  for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j++) ingot(chest, -0.165 + i * 0.162, 0.62, j * 0.241);
  const gold = ingot(set, 0, 0, 0);
  const pouch = new T.Group();
  set.add(pouch);
  box(pouch, 0, 0, 0, 0.126, 0.248, 0.25, 0x6b3518);
  box(pouch, 0, 0.083, 0, 0.136, 0.096, 0.263, 0x9a5131);
  box(pouch, 0, 0.015, 0, 0.15, 0.058, 0.056, brass);

  // Studio replay supplies only sampled face parameters. Keep expression and
  // speech evaluation local so neither the replay snapshot nor live rig is mutated.
  const portrait = { face: new FaceRig() };
  portrait.face.setScript([{ text: 'There you are.', start: 389 / 24, duration: 1.124 }]);
  const between = sampler();
  let cache: ReturnType<typeof bake>, poses: ReturnType<typeof animate>;
  function update(t: number, cast: FilmSetActors) {
    for (const [o] of scheduled) o.visible = false;
    set.visible = true;
    const actor = cast.actors.get('caleb'),
      horse = cast.horses.get('midnight')?.model;
    if (!actor || !horse) return;
    if (!cache) {
      midnight(horse.group);
      cache = bake(horse);
      poses = animate(cache);
    }
    // Studio cameras sample fractional frames. Only the cache indices are integral.
    const f = Math.max(-approach, Math.min(648, 24 * t - approach));
    t = f / 24;
    sync(t);
    const i = Math.floor(f),
      j = Math.min(i + 1, 648),
      alpha = f - i;
    const sample = i < 0 ? cache.runIn[i + approach] : cache[i];
    const next = j < 0 ? cache.runIn[j + approach] : cache[j];
    const p = between.rider(i < 0 ? sample.ride : poses[i], j < 0 ? next.ride : poses[j], alpha);
    const h = between.horse(sample.snap, next.snap, alpha);
    horse.applyLocomotionWorldIK(h);
    const { view, wardrobe } = actor;
    portrait.face.setExpression(f > 375 && f < 445 ? 'smirk' : 'focus');
    portrait.face.sampleAt(t);
    view.applyWorldPose(p, portrait);
    wardrobe?.updateWorld(p);
    const at = car(t);
    chest.rotation.y = at.yaw - Math.PI;
    chest.position
      .set(-0.755, DECK, -1.34)
      .applyQuaternion(chest.quaternion)
      .add(v(at.x, 0, at.z));
    pouch.position.copy(v(-0.215, 0.053, 0.012).applyQuaternion(p.torsoQ).add(p.pelvis));
    pouch.quaternion.copy(p.torsoQ);
    gold.visible = f < 451;
    gold.position
      .copy(goldAt(f))
      .lerp(p.hand[1], S(422, 426, f))
      .lerp(pouch.position, S(445, 451, f));
    gold.rotation.set(S(423, 437, f) * 1.3, 0.22, 0.2);
    return { p, h, speed: sample.speed, gold: gold.position };
  }
  return {
    update,
    hide() {
      for (const [o, visible] of scheduled) o.visible = visible;
      for (const [m, c] of paint) m.color.copy(c);
      world.scene.remove(set);
      set.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          for (const m of [o.material].flat()) m.dispose();
        }
      });
    },
  };
}
registerFilmSet(id, { build: stage });
