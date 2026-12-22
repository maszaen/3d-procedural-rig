import * as T from 'three';
import type { World } from '../world';
import { Kit, batchParts } from './kit';
import { landscape } from './terrain';
import { channels } from './channels';
import { chemical } from './chemical';
import { outlet } from './outlet';
import { dewatering } from './pump';

export function createWP07(scene: T.Scene): World {
  const group = new T.Group();
  group.name = 'Gold Mine • W.Pit 07';
  const k = new Kit(group);
  const walkables = landscape(k);
  const assemblies = k.group('Sistem pengolahan air', [0, 0, 0], 0, () => {
    channels(k);
    chemical(k);
    outlet(k);
    dewatering(k);
  });
  batchParts(assemblies);
  const sun = new T.DirectionalLight(0xffedd2, 2.48),
    hemi = new T.HemisphereLight(0xf6fbff, 0xe3c7a4, 1.43),
    rim = new T.DirectionalLight(0xc4e3ff, 0.46);
  sun.position.set(-220, 340, 165);
  rim.position.set(100, 72, -110);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -312, right: 312, top: 312, bottom: -312, near: 1, far: 940 });
  sun.shadow.normalBias = 0.045;
  sun.shadow.bias = -0.00008;
  sun.shadow.radius = 2;
  const targetMarker = new T.Mesh(new T.RingGeometry(0.3, 0.4, 32), new T.MeshBasicMaterial({ color: 0x44f5dd }));
  targetMarker.visible = false;
  targetMarker.rotation.x = -Math.PI / 2;
  group.add(targetMarker);
  scene.add(group, sun, sun.target, hemi, rim);
  function setTheme(s: T.Scene) {
    s.background = new T.Color(0xcde2e8);
    s.fog = new T.FogExp2(0xcde2e8, 0.00145);
  }
  function dispose(s: T.Scene) {
    s.remove(group, sun, sun.target, hemi, rim);
    const mats = new Set<T.Material>(),
      geos = new Set<T.BufferGeometry>(),
      maps = new Set<T.Texture>();
    group.traverse((o) => {
      if (o instanceof T.Mesh) {
        geos.add(o.geometry);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) mats.add(m);
        if (o instanceof T.InstancedMesh) o.dispose();
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => {
      Object.values(m).forEach((v) => {
        if (v instanceof T.Texture) maps.add(v);
      });
      m.dispose();
    });
    maps.forEach((t) => t.dispose());
    sun.shadow.dispose();
  }
  return { group, walkables, hemi, sun, rim, targetMarker, setTheme, dispose };
}
