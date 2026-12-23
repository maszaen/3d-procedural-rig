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
  const targetMarker = new T.Mesh(new T.RingGeometry(0.3, 0.4, 32), new T.MeshBasicMaterial({ color: 0x44f5dd }));
  targetMarker.visible = false;
  targetMarker.rotation.x = -Math.PI / 2;
  group.add(targetMarker);
  scene.add(group);
  function dispose(s: T.Scene) {
    s.remove(group);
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
  }
  // Siang film: awan 8K, matahari hangat, udara berdebu.
  const light = () => ({
    sky: 'awan' as const, airColor: '#b5c9d6', view: 1730, sunPower: 3.32, sunColor: '#ffefda', sunAzimuth: 122.12, sunHeight: 44.56, shadowSoft: 2.05,
    ambient: 1.43, ambientSky: '#f6fbff', ambientGround: '#e3c7a4', rim: 0.46, rimColor: '#c4e3ff', rimTurn: -79.85, rimHeight: 25.84,
  });
  return { group, walkables, targetMarker, light, dispose };
}
