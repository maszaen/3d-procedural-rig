import { PostFX } from '../src/sim/post';
import { createWorldFromSpec, buildTerrain } from '../src/sim/world';
import * as T from 'three';
import { buildLastBloomPack } from '../src/studio/wildWestPack';
import { serializeRigmoFile, parseRigmoJson } from '../src/studio/rigmoFormat';
import { stageHome } from '../src/studio/lastBloom/home/set';
import { fonts } from '../src/studio/lastBloom/scene';
import { evaluateActiveShot } from '../src/studio/cameraEval';

import { CAST } from '../src/studio/cast';
import { Locomotion } from '../src/sim/locomotion';
import { Terrain } from '../src/sim/terrain';
import { StickmanView } from '../src/sim/view';
import { Rig } from '../src/sim/rig';
import { HorseModel } from '../src/sim/horseModel';
import { Wardrobe } from '../src/studio/models';
export async function init(W = 960, H = 402, aa = false, shadow = true) {
  await fonts;
  const file = buildLastBloomPack(),
    text = serializeRigmoFile(file),
    project = parseRigmoJson(text).projects[1];
  const renderer = new T.WebGLRenderer({ antialias: aa, preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = shadow;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(45, W / H, 0.025, 228);
  if (file.map.id !== 'wild_west' || file.map.base !== 'town') throw Error('Expected built-in Wild West');
  const world = createWorldFromSpec(scene, buildTerrain('town'), file.map);
  world.targetMarker.visible = false;
  scene.remove(world.sun, world.sun.target, world.hemi, world.rim);
  world.group.traverse((o) => {
    if (o instanceof T.Mesh) o.castShadow = false;
  });
  scene.background = new T.Color(0xffe6c6);
  const tex = await new T.TextureLoader().loadAsync('/sky/sky_day_4k.jpg');
  tex.colorSpace = T.SRGBColorSpace;
  const sky = new T.Mesh(
    new T.SphereGeometry(220, 48, 24),
    new T.MeshBasicMaterial({ map: tex, side: T.BackSide, fog: false }),
  );
  scene.add(sky);
  scene.fog = new T.FogExp2(0xf2e9ce, 0.007);
  const key = new T.DirectionalLight(0xffebce, 2.18);
  key.castShadow = shadow;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.019;
  key.shadow.bias = -0.00038;
  Object.assign(key.shadow.camera, { near: 0.1, far: 65, left: -6, right: 6, bottom: -6, top: 6 });
  scene.add(new T.HemisphereLight(0xfff5ee, 0xc6ac94, 1.69), key, key.target);

  const cast = { actors: new Map(), horses: new Map() };
  for (const [name, id] of [
    ['caleb', 'bloom_caleb'],
    ['billy', 'btr_billy'],
    ['ruth', 'bloom_ruth'],
  ]) {
    const view = new StickmanView(),
      rig = new Rig(new Locomotion(new Terrain()));
    view.setTheme('light');
    const wardrobe = new Wardrobe(
      CAST.find((a) => a.id === id)!,
      view,
    );
    scene.add(view.group);
    cast.actors.set(name, { view, rig, wardrobe });
  }
  for (const name of ['midnight', 'sunny']) {
    const model = new HorseModel();
    model.setCoat(name === 'midnight' ? 'grulla' : 'palomino');
    model.setTheme('light');
    scene.add(model.group);
    cast.horses.set(name, { model });
  }
  const movie = stageHome({ root: world.group, scene, train: world.train });
  const post = new PostFX(renderer, scene, camera, W, H);
  const data = [];
  const q = (a: T.Vector3) => a.toArray();
  for (let f = 0; f < project.duration; f++) {
    const { poses, h, cup } = movie.update(f / 24, cast)!;
    data.push({
      f,
      actors: poses.map((p) => ({
        head: q(p.headC),
        pelvis: q(p.pelvis),
        hands: p.hand.map(q),
        ankles: p.ankle.map(q),
      })),
      horses: h.map((a) => ({ x: a.x, z: a.z, hoof: a.hoovesWorld.map((u) => u.y - a.groundY) })),
      cup: q(cup),
    });
  }
  function render(f: number) {
    world.updateDynamic?.(f / 24);
    movie.update(f / 24, cast);
    const c = evaluateActiveShot(project.cinematography, f);
    camera.position.set(...c.eye);
    camera.lookAt(...c.target);
    camera.fov = (360 / Math.PI) * Math.atan(12 / c.focal);
    camera.near = 0.05;
    camera.updateProjectionMatrix();
    sky.position.copy(camera.position);
    key.target.position.set(...c.target);
    key.position.copy(key.target.position).add(new T.Vector3(10, 13, 6));
    if (f >= 121 && f < 192) {
      post.setDof(c.focusDist, c.aperture, { fstop: c.fstop!, focalMm: c.focal, aspect: W / H });
      post.render(1 / 24);
    } else renderer.render(scene, camera);

    return renderer.domElement.toDataURL('image/jpeg', 0.945).split(',')[1];
  }
  Object.assign(window, { render, data, renderer });
  return { text, n: project.duration };
}
