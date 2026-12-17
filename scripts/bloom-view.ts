import { createWorldFromSpec, buildTerrain } from '../src/sim/world';
import * as T from 'three';
import { buildLastBloomPack } from '../src/studio/wildWestPack';
import { serializeRigmoFile, parseRigmoJson } from '../src/studio/rigmoFormat';
import { stage } from '../src/studio/lastBloom/set';
import { fonts } from '../src/studio/lastBloom/scene';
import { id, X, Z, approach, bounds } from '../src/studio/lastBloom/marks';
import { centroid } from '../src/studio/lastBloom/action';
import { evaluateActiveShot } from '../src/studio/cameraEval';
import { overlayFor } from '../src/studio/filmOverlay';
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
    project = parseRigmoJson(text).projects[0];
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
  const view = new StickmanView(),
    rig = new Rig(new Locomotion(new Terrain())),
    model = new HorseModel();
  view.setTheme('light');
  model.setCoat('grulla');
  model.setTheme('light');
  const wardrobe = new Wardrobe(
    CAST.find((a) => a.id === 'bloom_caleb')!,
    view,
  );
  scene.add(view.group, model.group);
  const cast = {
    actors: new Map([['caleb', { rig, view, wardrobe }]]),
    horses: new Map([['midnight', { model }]]),
  } as any;
  const movie = stage({ root: world.group, scene, train: world.train });
  const overlay = overlayFor(id)!;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const data = [];
  for (let f = 0; f < 648 + approach; f++) {
    const { p, h, speed, gold } = movie.update(f / 24, cast)!;
    const z = Z((f - approach) / 24),
      c = evaluateActiveShot(project.cinematography, f);
    const q = (u: T.Vector3) => [u.x - X, u.y, u.z - z];
    data.push({
      f,
      shot: c.cutLabel,
      c: q(centroid(p)),
      pelvis: q(p.pelvis),
      ankle: p.ankle.map(q),
      hand: p.hand.map(q),
      gold: q(gold),
      head: q(p.headC),
      speed,
      z,
      ground: h.groundY,
      hoof: h.hoovesWorld.map((u) => u.y),
      horse: [h.x - X, h.barrelY, h.z - z],
    });
  }
  function render(f: number, side = false) {
    const t = f / 24;
    if (f < 648 + approach) {
      world.updateDynamic?.(t);
      movie.update(t, cast);
      const c = evaluateActiveShot(project.cinematography, f);
      const z = Z(t - approach / 24);
      if (side) {
        camera.position.set(X + 1.6, 2.98, z + 5.5);
        camera.lookAt(X + 1.6, 1.95, z);
        camera.fov = 42;
      } else {
        camera.position.set(...c.eye);
        camera.lookAt(...c.target);
        camera.fov = (360 / Math.PI) * Math.atan(12 / c.focal);
      }
      camera.near = f>=245 && f<348 ? 1.05 : 0.025;
      camera.updateProjectionMatrix();
      sky.position.copy(camera.position);
      key.target.position.set(...c.target);
      key.position.copy(key.target.position).add(new T.Vector3(10, 13, 6));
      renderer.render(scene, camera);
      g.drawImage(renderer.domElement, 0, 0);
    }
    overlay(g, W, H, t, () => null);
    return canvas.toDataURL('image/jpeg', 0.945).split(',')[1];
  }
  Object.assign(window, { render, data, renderer });
  return { text, n: project.duration, bounds, log: renderer.info.render };
}
